# Portfólio · Lucas Borges Krziminski

Portfólio de visão computacional: leitura de placas de carros e caminhões em vídeo e avaliação da caçamba de basculantes, com os vídeos dos resultados, a ficha técnica e o registro das decisões do projeto.

**Site:** https://lucasborgeskrz.github.io

## O que tem no site
- Painel com 6 casos em vídeo (carro, moto, caminhão à noite e as duas gerações do basculante).
- Simulador de votação entre quadros, feito com as leituras reais do OCR.
- Alertas sonoros gerados por código, ficha técnica e decisões documentadas.

## Como foi feito
Site estático em HTML, CSS e JavaScript puros, sem build e sem dependências. Os vídeos ficam em `assets/media/` e as leituras do simulador em `leituras.js`.

Para ver no computador, abra `index.html`. Se os vídeos não tocarem, sirva a pasta:

```
npx http-server . -p 5173
```

## Contato
- E-mail: lucasborgesk0@gmail.com
- LinkedIn: https://www.linkedin.com/in/lucas-borges-krziminski
- GitHub: https://github.com/LucasBorgesKrz
