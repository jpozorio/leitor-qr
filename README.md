# Leitor QR

Leitor de QR code instalável no celular (PWA): funciona offline, sem anúncios e sem enviar nada para a internet.

**Abrir:** https://jpozorio.github.io/leitor-qr/

## Instalar

- **Android (Chrome):** abra o link e toque em **Instalar** (ou menu ⋮ → *Adicionar à tela inicial*).
- **iPhone (Safari):** abra o link, toque em Compartilhar → *Adicionar à Tela de Início*.

## O que faz

- Lê pela câmera ou a partir de uma imagem da galeria
- Reconhece links, Wi-Fi, Pix copia e cola, telefone, e-mail, SMS e localização
- Mostra o domínio do link antes de abrir; nunca abre nada sozinho
- Lanterna, nos aparelhos que permitem
- Histórico das últimas 100 leituras, salvo só no aparelho (inclui senhas de Wi-Fi lidas)

## Desenvolver

Sem build nem dependências para instalar:

```bash
python3 -m http.server 8000   # http://localhost:8000
```

A câmera exige HTTPS ou `localhost`. Ao publicar uma mudança, aumente `VERSAO` em `sw.js`;
sem isso, os celulares continuam com a versão em cache.

A decodificação usa [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.8 (MIT), incluída em `vendor/`.
