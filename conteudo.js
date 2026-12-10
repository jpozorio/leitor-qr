'use strict';
// Interpreta o texto lido. `abrir` só é preenchido para esquemas conhecidos;
// nada é aberto automaticamente.

function interpretarWifi(texto) {
  const campos = {};
  for (const [, chave, valor] of texto.slice(5).matchAll(/([A-Z]+):((?:\\.|[^\\;])*);/gi)) {
    campos[chave.toUpperCase()] = valor.replace(/\\(.)/g, '$1');
  }
  return campos;
}

const ESQUEMAS = {
  tel: ['Telefone', 'Ligar'],
  mailto: ['E-mail', 'Escrever e-mail'],
  sms: ['SMS', 'Abrir mensagem'],
  smsto: ['SMS', 'Abrir mensagem'],
  geo: ['Localização', 'Abrir no mapa'],
};

function interpretar(bruto) {
  const texto = bruto.trim();
  const base = { tipo: 'Texto', destaque: '', texto: bruto, abrir: '', rotulo: 'Abrir', copiar: bruto, rotuloCopiar: 'Copiar' };

  if (/^WIFI:/i.test(texto)) {
    const w = interpretarWifi(texto);
    if (w.S) {
      return { ...base, tipo: 'Rede Wi-Fi', destaque: w.S, texto: w.P ? `Senha: ${w.P}` : 'Rede sem senha',
        copiar: w.P || w.S, rotuloCopiar: w.P ? 'Copiar senha' : 'Copiar nome' };
    }
  }

  if (/^000201/.test(texto) && /br\.gov\.bcb\.pix/i.test(texto)) {
    return { ...base, tipo: 'Pix copia e cola', rotuloCopiar: 'Copiar código Pix' };
  }

  const esquema = /^([a-z]+):/i.exec(texto)?.[1].toLowerCase();
  if (esquema && Object.hasOwn(ESQUEMAS, esquema)) {
    const [tipo, rotulo] = ESQUEMAS[esquema];
    return { ...base, tipo, rotulo, abrir: texto.replace(/^smsto:/i, 'sms:') };
  }

  if (/^(https?:\/\/|www\.)\S+$/i.test(texto)) {
    try {
      const url = new URL(/^www\./i.test(texto) ? `https://${texto}` : texto);
      // O domínio real fica em evidência para conferir antes de abrir.
      return { ...base, tipo: url.protocol === 'http:' ? 'Link sem criptografia (http)' : 'Link',
        destaque: url.hostname, abrir: url.href, rotulo: 'Abrir link' };
    } catch { /* não é uma URL válida: trata como texto */ }
  }
  return base;
}

if (typeof module !== 'undefined') module.exports = { interpretar };
