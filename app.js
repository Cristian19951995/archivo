const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_KEY = 'sb_publishable_8cV_-6JO4JIcwg8iaUG0UA_QFSEeTn1';
const BUCKET = 'archivos-publicos';

let supabaseClient;
let todosLosArchivos = [];

// Verificar que la librería cargó correctamente
if (!window.supabase) {
  document.getElementById('stats').textContent = 'Error: No se pudo cargar la librería de Supabase.';
} else {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
}

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');

dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('dragover');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  if (e.dataTransfer.files.length) subirMultiples(e.dataTransfer.files);
});
fileInput.addEventListener('change', () => {
  if (fileInput.files.length) subirMultiples(fileInput.files);
});

async function subirMultiples(archivos) {
  if (!supabaseClient) return;
  const estado = document.getElementById('estado');
  const lista = Array.from(archivos);
  estado.textContent = `Subiendo ${lista.length} archivo(s) en paralelo...`;

  const promesas = lista.map(async (archivo) => {
    const limpio = archivo.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const nombreFinal = `${Date.now()}_${limpio}`;
    return supabaseClient.storage.from(BUCKET).upload(nombreFinal, archivo, {
      cacheControl: '3600',
      upsert: false
    });
  });

  const resultados = await Promise.all(promesas);
  const errores = resultados.filter(r => r.error);

  if (errores.length > 0) {
    estado.style.color = '#ef4444';
    estado.textContent = `Error al subir: ${errores[0].error.message}`;
  } else {
    estado.style.color = '#38bdf8';
    estado.textContent = `¡${lista.length} archivo(s) subidos con éxito!`;
    fileInput.value = '';
    cargarArchivos();
  }
}

async function cargarArchivos() {
  if (!supabaseClient) return;
  const stats = document.getElementById('stats');
  stats.textContent = 'Conectando con Supabase...';

  try {
    const { data, error } = await supabaseClient.storage.from(BUCKET).list('', {
      limit: 200,
      sortBy: { column: 'created_at', order: 'desc' }
    });

    if (error) {
      stats.style.color = '#ef4444';
      stats.textContent = 'Error de Supabase: ' + error.message;
      return;
    }

    stats.style.color = '#94a3b8';
    todosLosArchivos = (data || []).filter(f => f.name !== '.emptyFolderPlaceholder');
    filtrarArchivos();
  } catch (err) {
    stats.style.color = '#ef4444';
    stats.textContent = 'Error de red: ' + err.message;
  }
}

function filtrarArchivos() {
  const texto = document.getElementById('buscador').value.toLowerCase();
  const tipo = document.getElementById('filtroTipo').value;
  const grid = document.getElementById('gridArchivos');

  const filtrados = todosLosArchivos.filter(archivo => {
    const coincideTexto = archivo.name.toLowerCase().includes(texto);
    const ext = archivo.name.split('.').pop().toLowerCase();

    if (!coincideTexto) return false;
    if (tipo === 'imagen') return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext);
    if (tipo === 'video') return ['mp4', 'webm', 'mov', 'mkv'].includes(ext);
    if (tipo === 'audio') return ['mp3', 'wav', 'ogg', 'm4a'].includes(ext);
    if (tipo === 'otros') return !['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'mp4', 'webm', 'mov', 'mkv', 'mp3', 'wav', 'ogg', 'm4a'].includes(ext);
    return true;
  });

  document.getElementById('stats').textContent = `${filtrados.length} archivo(s) visibles`;
  grid.innerHTML = '';

  filtrados.forEach(archivo => {
    const { data: urlData } = supabaseClient.storage.from(BUCKET).getPublicUrl(archivo.name);
    const url = urlData.publicUrl;
    const ext = archivo.name.split('.').pop().toLowerCase();
    const tamanoKB = archivo.metadata?.size ? (archivo.metadata.size / 1024).toFixed(1) + ' KB' : '';

    let previewHTML = `<div class="icon">📄</div>`;
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) {
      previewHTML = `<img src="${url}" loading="lazy" alt="${archivo.name}">`;
    } else if (['mp4', 'webm', 'mov'].includes(ext)) {
      previewHTML = `<video src="${url}" preload="metadata" controls></video>`;
    } else if (['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) {
      previewHTML = `<audio src="${url}" controls style="width:90%"></audio>`;
    }

    const card = document.createElement('div');
    card.className = 'file-card';
    card.innerHTML = `
      <div class="preview">${previewHTML}</div>
      <div class="info">
        <div class="name" title="${archivo.name}">${archivo.name}</div>
        <div class="meta">${ext.toUpperCase()} • ${tamanoKB}</div>
        <div class="actions">
          <a href="${url}" target="_blank" class="btn-open">Abrir</a>
          <button class="btn-copy" onclick="copiarEnlace('${url}', this)">Copiar URL</button>
          <button class="btn-del" onclick="borrarArchivo('${archivo.name}')">✕</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function copiarEnlace(url, boton) {
  navigator.clipboard.writeText(url);
  const original = boton.textContent;
  boton.textContent = '¡Copiado!';
  setTimeout(() => boton.textContent = original, 1500);
}

async function borrarArchivo(nombre) {
  if (!confirm(`¿Eliminar ${nombre}?`)) return;
  const { error } = await supabaseClient.storage.from(BUCKET).remove([nombre]);
  if (error) {
    alert('Error al borrar: ' + error.message);
  } else {
    cargarArchivos();
  }
}

cargarArchivos();
