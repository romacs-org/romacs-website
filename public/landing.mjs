const canvas = document.querySelector('.mark canvas')
const title = canvas.parentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function program(gl, fragment) {
  const pipeline = gl.createProgram()
  function attach(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(pipeline, shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER, `#version 300 es
    void main() {
      vec2 uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(uv * 2. - 1., 0., 1.);
    }`)
  attach(gl.FRAGMENT_SHADER, fragment)
  gl.linkProgram(pipeline)
  if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pipeline))
  gl.useProgram(pipeline)
  return pipeline
}

function renderer(gl, source, field) {
  const pipeline = program(gl, source)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, field)
  const resolution = gl.getUniformLocation(pipeline, 'resolution')
  const motion = gl.getUniformLocation(pipeline, 'motion')

  function resize() {
    const {width, height} = canvas.getBoundingClientRect()
    const scale = Math.min(900 / height, Math.max(1.5, devicePixelRatio))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform3f(resolution, canvas.width, canvas.height, scale)
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  return (yaw, pitch, light, assembly) => {
    gl.uniform4f(motion, yaw, pitch, light, assembly)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

function swing(t) {
  const x = 1 - Math.abs(t % 2 - 1)
  return x < .5 ? 4*x**3 : 1 - 4*(1-x)**3
}

// Invert the horizontal component of Romacs's assembly cubic-bezier(.25,0,.4,1).
function assemble(t) {
  if (t >= 1) return 1
  let x = t
  for (let i = 0; i < 5; i++) {
    x -= (x * (.75 - .3*x + .55*x*x) - t) / (.75 - .6*x + 1.65*x*x)
  }
  return x*x*(3 - 2*x)
}

function animate(gl, draw) {
  const assemblyTime = canvas.closest('.home') ? 3 : 1.5
  let start, frame, last = -Infinity
  function tick(now) {
    start ??= now
    const t = (now - start) / 1000
    if (t - last >= 1/60 - .001) {
      draw(17 - 34*swing(t/9), -5 + 14*swing(t/13), t%7/7, assemble(t/assemblyTime))
      last = t
    }
    frame = requestAnimationFrame(tick)
  }
  function update() {
    cancelAnimationFrame(frame)
    const running = !reduced.matches && !gl.isContextLost()
    title.classList.toggle('running', running)
    if (!document.hidden && running) frame = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', update)
  reduced.addEventListener('change', update)
  canvas.addEventListener('webglcontextlost', update)
  update()
}

async function start() {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false})
  if (!gl) return
  const field = new Image()
  field.src = new URL('field.png', import.meta.url)
  const [response] = await Promise.all([fetch(new URL('landing.frag', import.meta.url)), field.decode()])
  if (!response.ok) throw Error(response.statusText)
  animate(gl, renderer(gl, await response.text(), field))
}

if (!reduced.matches) {
  start().catch(error => console.warn('Static landing', error))
    .finally(() => title.classList.remove('pending'))
}
