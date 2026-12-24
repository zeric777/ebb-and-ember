// Thin helpers over WebGL2: compiling programs, uploading meshes, textures and render targets.

export function openContext(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL 2. Please open it in a current desktop Chrome.');
  gl.hdr = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');
  return gl;
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n${source}`);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`${gl.getShaderInfoLog(shader)}\n${source.slice(0, 200)}`);
  return shader;
}

/** A linked program with a uniform setter that picks the call from the uniform's declared type. */
export function createProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const uniforms = new Map();
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  let unit = 0;
  gl.useProgram(program);
  for (let i = 0; i < count; i += 1) {
    const info = gl.getActiveUniform(program, i);
    const location = gl.getUniformLocation(program, info.name);
    const entry = { type: info.type, location, unit: -1 };
    if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_SHADOW) {
      entry.unit = unit;
      gl.uniform1i(location, unit);
      unit += 1;
    }
    uniforms.set(info.name.replace('[0]', ''), entry);
  }
  function set(name, value) {
    const u = uniforms.get(name);
    if (!u) return;
    switch (u.type) {
      case gl.FLOAT: gl.uniform1f(u.location, value); break;
      case gl.INT: gl.uniform1i(u.location, value); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.location, value); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.location, value); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u.location, value); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.location, false, value); break;
      default:
        gl.activeTexture(gl.TEXTURE0 + u.unit);
        gl.bindTexture(gl.TEXTURE_2D, value);
    }
  }
  return {
    use(values) {
      gl.useProgram(program);
      for (const name in values) set(name, values[name]);
    },
    set,
  };
}

export function createBuffer(gl, data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(target, buffer);
  gl.bufferData(target, data, usage);
  return buffer;
}

export const MESH_STRIDE = 40;

/** Upload a mesh builder's floats (position 3, normal 3, colour and glow 4) as a drawable. */
export function uploadMesh(gl, builder) {
  const vertices = createBuffer(gl, new Float32Array(builder.data));
  const mesh = { vertices, count: builder.data.length / 10, vao: gl.createVertexArray() };
  gl.bindVertexArray(mesh.vao);
  bindMeshAttributes(gl, mesh);
  gl.bindVertexArray(null);
  return mesh;
}

export function bindMeshAttributes(gl, mesh) {
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices);
  [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([index, size, offset]) => {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, MESH_STRIDE, offset);
  });
}

export function createTexture(gl, { width, height, internal, format, type, data = null, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, mipmap = false }) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}

/** A colour target the bloom chain and the final pass read back. */
export function createColorTarget(gl, width, height) {
  const texture = createTexture(gl, {
    width, height, internal: gl.hdr ? gl.RGBA16F : gl.RGBA8, format: gl.RGBA, type: gl.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
  });
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return {
    texture, framebuffer, width, height,
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(framebuffer);
    },
  };
}

/** The multisampled target the scene is drawn into before it is resolved. */
export function createSceneTarget(gl, width, height) {
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  const color = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, color);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.hdr ? gl.RGBA16F : gl.RGBA8, width, height);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
  const depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  return {
    framebuffer,
    dispose() {
      gl.deleteRenderbuffer(color);
      gl.deleteRenderbuffer(depth);
      gl.deleteFramebuffer(framebuffer);
    },
  };
}

export function createShadowTarget(gl, size) {
  const texture = createTexture(gl, { width: size, height: size, internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT });
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  return { texture, framebuffer, size };
}
