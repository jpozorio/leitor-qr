'use strict';
const $ = (id) => document.getElementById(id);
const video = $('video');

/* ---------- Decodificador ---------- */
ZXingWASM.prepareZXingModule({
  overrides: { locateFile: (arquivo) => new URL(`vendor/${arquivo}`, document.baseURI).href },
});

async function decodificar(canvas, fonte, sx, sy, sw, sh, ladoMax, caprichar) {
  const escala = Math.min(1, ladoMax / Math.max(sw, sh));
  canvas.width = Math.max(1, Math.round(sw * escala));
  canvas.height = Math.max(1, Math.round(sh * escala));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; // imagens com fundo transparente
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(fonte, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const dados = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const achados = await ZXingWASM.readBarcodes(dados, {
    formats: ['QRCode'], maxNumberOfSymbols: 1, tryHarder: caprichar,
  });
  return achados.find((r) => r.isValid && r.text)?.text;
}

/* ---------- Câmera ---------- */
const canvasCamera = document.createElement('canvas');
let stream = null;
let sessao = 0; // invalida aberturas e laços antigos da câmera

function pararCamera() {
  sessao++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  $('btn-lanterna').hidden = true;
  $('btn-lanterna').setAttribute('aria-pressed', 'false');
}

function avisar(texto) {
  $('aviso-texto').textContent = texto;
  $('aviso').hidden = false;
  $('mira').hidden = true;
}

const podeLer = () => !document.hidden && !document.querySelector('dialog[open]');

async function iniciarCamera() {
  pararCamera();
  const minha = sessao;
  if (!navigator.mediaDevices?.getUserMedia) {
    avisar('Este navegador não dá acesso à câmera. Você ainda pode ler um QR code a partir de uma imagem.');
    return;
  }
  try {
    const novo = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    if (minha !== sessao) {
      novo.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = novo;
    video.srcObject = novo;
    $('aviso').hidden = true;
    $('mira').hidden = false;
    const faixa = novo.getVideoTracks()[0];
    const recursos = faixa.getCapabilities?.() ?? {};
    $('btn-lanterna').hidden = !recursos.torch;
    if (recursos.focusMode?.includes('continuous')) {
      faixa.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    }
    await video.play().catch(() => {});
    lerQuadros(minha);
  } catch (erro) {
    if (minha !== sessao) return;
    avisar({
      NotAllowedError: 'A câmera está bloqueada. Permita o acesso nas configurações do site e toque em “Ativar câmera”.',
      NotFoundError: 'Nenhuma câmera encontrada. Você pode ler um QR code a partir de uma imagem.',
      NotReadableError: 'A câmera está em uso por outro aplicativo. Feche-o e tente de novo.',
    }[erro.name] ?? 'Não foi possível abrir a câmera. Tente de novo.');
  }
}

async function lerQuadros(minha) {
  let n = 0;
  while (minha === sessao) {
    const { videoWidth: w, videoHeight: h } = video;
    if (w && podeLer()) {
      try {
        // Alterna entre o centro (QR pequeno ou distante) e o quadro inteiro.
        const lado = Math.min(w, h) * 0.75;
        const texto = n++ % 2
          ? await decodificar(canvasCamera, video, 0, 0, w, h, 1000, false)
          : await decodificar(canvasCamera, video, (w - lado) / 2, (h - lado) / 2, lado, lado, 800, true);
        if (texto && minha === sessao && podeLer()) aoLer(texto);
      } catch (erro) {
        console.error(erro);
        if (minha !== sessao) return;
        pararCamera();
        avisar('O leitor não carregou. Verifique a conexão e abra o aplicativo de novo.');
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 80));
  }
}

$('btn-lanterna').onclick = async () => {
  const ligar = $('btn-lanterna').getAttribute('aria-pressed') !== 'true';
  try {
    await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: ligar }] });
    $('btn-lanterna').setAttribute('aria-pressed', String(ligar));
  } catch {
    toast('Não foi possível usar a lanterna.');
  }
};
$('tentar').onclick = iniciarCamera;
document.addEventListener('visibilitychange', () => (document.hidden ? pararCamera() : iniciarCamera()));

/* ---------- Imagem ---------- */
$('btn-imagem').onclick = () => $('arquivo').click();
$('arquivo').onchange = async () => {
  const arquivo = $('arquivo').files[0];
  $('arquivo').value = '';
  if (!arquivo) return;
  try {
    const img = await createImageBitmap(arquivo);
    const canvas = document.createElement('canvas');
    let texto;
    for (const lado of [1600, 800, 3000]) {
      texto = await decodificar(canvas, img, 0, 0, img.width, img.height, lado, true);
      if (texto) break;
    }
    img.close();
    if (texto) aoLer(texto);
    else toast('Nenhum QR code encontrado na imagem.');
  } catch (erro) {
    console.error(erro);
    toast('Não foi possível ler essa imagem.');
  }
};

/* ---------- Resultado ---------- */
let atual = null;

function aoLer(texto) {
  navigator.vibrate?.(60);
  salvar(texto);
  mostrar(texto);
}

function mostrar(texto) {
  atual = interpretar(texto);
  $('res-tipo').textContent = atual.tipo;
  $('res-destaque').textContent = atual.destaque;
  $('res-texto').textContent = atual.texto;
  $('res-abrir').hidden = !atual.abrir;
  if (atual.abrir) $('res-abrir').href = atual.abrir;
  else $('res-abrir').removeAttribute('href');
  $('res-abrir').textContent = atual.rotulo;
  $('res-copiar').textContent = atual.rotuloCopiar;
  $('res-compartilhar').hidden = !navigator.share;
  if (!$('resultado').open) $('resultado').showModal();
}

$('res-copiar').onclick = async () => {
  try {
    await navigator.clipboard.writeText(atual.copiar);
    $('res-copiar').textContent = 'Copiado';
  } catch {
    $('res-copiar').textContent = 'Não foi possível copiar';
  }
};
$('res-compartilhar').onclick = () => navigator.share({ text: atual.copiar }).catch(() => {});
$('res-fechar').onclick = () => $('resultado').close();
$('hist-fechar').onclick = () => $('historico').close();
for (const d of document.querySelectorAll('dialog')) {
  // Toque fora do painel fecha.
  d.addEventListener('click', (e) => {
    if (e.target === d && e.clientY < d.getBoundingClientRect().top) d.close();
  });
}

let relogioToast;
function toast(texto) {
  $('toast').textContent = texto;
  clearTimeout(relogioToast);
  relogioToast = setTimeout(() => { $('toast').textContent = ''; }, 3500);
}

/* ---------- Histórico (só neste aparelho) ---------- */
const CHAVE = 'leitor-qr:historico';
const LIMITE = 100;

function historico() {
  try {
    const itens = JSON.parse(localStorage.getItem(CHAVE));
    return Array.isArray(itens) ? itens : [];
  } catch {
    return [];
  }
}

function salvar(texto) {
  const itens = [{ texto, quando: Date.now() }, ...historico().filter((i) => i.texto !== texto)].slice(0, LIMITE);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(itens));
  } catch { /* sem espaço ou modo privado */ }
}

function desenharHistorico() {
  const itens = historico();
  const formato = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  $('lista').replaceChildren(...itens.map(({ texto, quando }) => {
    const info = interpretar(texto);
    const titulo = document.createElement('span');
    titulo.textContent = info.tipo === 'Rede Wi-Fi' ? info.destaque : texto;
    const detalhe = document.createElement('small');
    detalhe.textContent = `${info.tipo} · ${formato.format(quando)}`;
    const botao = document.createElement('button');
    botao.append(titulo, detalhe);
    botao.onclick = () => { $('historico').close(); mostrar(texto); };
    const li = document.createElement('li');
    li.append(botao);
    return li;
  }));
  $('vazio').hidden = itens.length > 0;
  $('hist-limpar').hidden = itens.length === 0;
}
$('btn-historico').onclick = () => { desenharHistorico(); $('historico').showModal(); };
$('hist-limpar').onclick = () => {
  if (!confirm('Apagar todas as leituras salvas?')) return;
  try {
    localStorage.removeItem(CHAVE);
  } catch { /* nada salvo */ }
  desenharHistorico();
};

/* ---------- PWA ---------- */
let convite = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  convite = e;
  $('instalar').hidden = false;
});
$('instalar').onclick = () => { convite?.prompt(); convite = null; $('instalar').hidden = true; };
addEventListener('appinstalled', () => { $('instalar').hidden = true; });
navigator.serviceWorker?.register('sw.js').catch(console.error);

if (!document.hidden) iniciarCamera();
