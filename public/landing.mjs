const canvas = document.querySelector('.mark canvas')
const title = canvas.parentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

let finishIntro
export const logoReady = new Promise(resolve => { finishIntro = resolve })
logoReady.then(() => title.classList.add('ready'))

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

function animate(gl, draw) {
  const assemblyTime = canvas.closest('.home') ? 2.8 : 1.4
  let start, frame, last = -Infinity, visible = true
  function tick(now) {
    start ??= now
    const t = (now - start) / 1000
    if (t - last >= 1/60 - .001) {
      draw(12 - 19*swing(t/9), -6 + 10*swing(t/13), t%7/7, Math.min(t/assemblyTime, 1))
      if (last < assemblyTime && t >= assemblyTime) finishIntro()
      last = t
    }
    frame = requestAnimationFrame(tick)
  }
  function update() {
    cancelAnimationFrame(frame)
    const running = !reduced.matches && !gl.isContextLost()
    title.classList.toggle('running', running)
    if (!running || !visible) finishIntro()
    if (visible && !document.hidden && running) frame = requestAnimationFrame(tick)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    update()
  }).observe(canvas)
  document.addEventListener('visibilitychange', update)
  reduced.addEventListener('change', update)
  canvas.addEventListener('webglcontextlost', update)
  update()
}

async function start() {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false})
  if (!gl) return finishIntro()
  const field = new Image()
  field.src = new URL('field.png', import.meta.url)
  const [response] = await Promise.all([fetch(new URL('landing.frag', import.meta.url)), field.decode()])
  if (!response.ok) throw Error(response.statusText)
  animate(gl, renderer(gl, await response.text(), field))
}

if (!reduced.matches) {
  start().catch(error => {
    console.warn('Static landing', error)
    finishIntro()
  }).finally(() => title.classList.remove('pending'))
} else {
  finishIntro()
}
