/* =========================================================
   CPPEM · LIVE DE REDAÇÃO — Prof.ª Shayenne · 27/11, 19h30
   -----------------------------------------------------
   A página tem um trabalho só: capturar o lead e entregar o
   PDF. O caminho é sempre o mesmo, sem bifurcação:

     submit → valida → dispara o Lead → grava na planilha
            → troca o cartão → conta 5s → baixa o PDF

   O Lead é disparado ANTES da gravação e da troca de tela
   (TRACKING.md §7.6): qualquer coisa que tire o visitante da
   página depois disso já encontra o evento enviado.

   O download usa um clique sintético em um <a download> em vez
   de window.location: trocar a location por um PDF faz o
   navegador abrir o visualizador embutido em algumas
   plataformas (iOS, Android), e aí a pessoa sai da página sem
   o arquivo salvo. Com o clique, a página continua aberta —
   é nela que está o link da live.
   ========================================================= */
(function () {
  "use strict";

  var CONFIG = {

    /* Apps Script publicado como "App da Web" na planilha de leads do CPPEM
       (o mesmo /exec usado por livepmpe, mentoria-individual e alvorada). O
       ?aba=NOME escolhe a aba de destino e ela é criada se não existir. */
    sheetBase: "https://script.google.com/macros/s/AKfycbxdFplWVSfhTjvyIA7HIWb645xRjGNhBVhTdTf5UMjo0lSpW_A_jCuys0qB4uImKXPQ/exec",
    sheetAba:  "LIVE_REDACAO_2711",

    /* ⚠ PREENCHER ANTES DE PUBLICAR — link da transmissão no YouTube.
       Enquanto estiver vazio, o botão "Entrar na live" não aparece no cartão
       de confirmação: é melhor não oferecer o botão do que levar o inscrito
       para uma página de erro. O PDF continua sendo entregue normalmente. */
    youtube: "",

    /* Hora da live, com fuso explícito (-03:00). Sem o fuso, o navegador
       leria "19:30" como hora LOCAL do visitante, e quem estiver em outro
       fuso veria a contagem errada. */
    inicio: "2026-11-27T19:30:00-03:00",

    /* O arquivo entregue. O nome do atributo download é o nome que o
       inscrito vê na pasta de downloads — por isso ele é descritivo e sem
       acento, que alguns navegadores truncam. */
    pdf: "public/material-live-redacao-2711.pdf?v=2",

    /* Segundos de espera antes do download automático. O mesmo número
       alimenta o texto, a barra e o timer: um lugar só. */
    esperaDownload: 5,

    /* Rótulo do evento no dataLayer. NÃO vai para a planilha: o backend
       escreve por nome de coluna e não tem coluna "Produto" — o que separa
       os leads desta página dos das outras landings é a Pagina URL. */
    pagina: "Live Redação PMPE 27/11"
  };

  var SHEET_URL = CONFIG.sheetBase + "?aba=" + CONFIG.sheetAba;

  /* =========================================================
     Emissor de Lead — Modelo A (TRACKING.md §5): quem dispara é o PAINEL

     REGRA DE OURO: deve existir EXATAMENTE UM emissor de Lead.

     A regra de conversão do painel da PixelX dispara no evento `submit`,
     vinculada ao id do <form> (IPEyzyfmJhKQEYIXAlZH). É por isso que a
     barreira lá embaixo PROPAGA quando os dados são válidos: cortar a
     propagação ali zeraria a conversão.

     Consequência obrigatória (§11-D): este site NÃO pode ter emissor
     próprio. Nada de `fbq`, nada de push de Lead no dataLayer, nada de
     chamada manual à PixelX — e por isso não existe nenhuma aqui.

     POR QUE NÃO O MODELO B (chamada manual no site)

     Uma chamada manual a `send_event` é NÃO-ROTEADA: não passa por regra de
     conversão nenhuma, então a PixelX entrega pelo padrão da conta — que
     pode ser todos os destinos ou nenhum. Foi o que aconteceu no PMPE
     (§8.7), onde o Lead manual não chegou a tag Meta nenhuma.

     Quem roteia é a REGRA, e a regra só existe atrelada ao id do <form>.
     ========================================================= */
  var PHONE_MODE = "celular_br";  // "celular_br" | "celular_ou_fixo_br" | "internacional"

  /* Os ids vêm da nomenclatura canônica (§6.0) e são o vínculo com o painel:
     não renomeie nenhum sem trocar também no index.html. */
  var form          = document.getElementById("IPEyzyfmJhKQEYIXAlZH");
  var nomeInput     = document.getElementById("lead_name");
  var emailInput    = document.getElementById("lead_email");
  var telefoneInput = document.getElementById("lead_phone");

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* =========================================================
     UTMs — first touch

     As UTMs só existem na URL do PRIMEIRO acesso. Se a pessoa recarrega,
     volta pelo histórico, ou o link do anúncio passa por um redirect, o
     ?utm_source= já não está mais lá na hora do submit — e o lead chegaria
     na planilha sem origem nenhuma. Por isso gravamos no load e lemos do
     storage no envio. O try/catch cobre navegador com storage bloqueado
     (aba anônima, ITP), onde o comportamento volta a ser o antigo em vez de
     quebrar o formulário.
     ========================================================= */
  var UTM_CAMPOS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];

  (function guardarUTMs() {
    var qs = new URLSearchParams(window.location.search);
    UTM_CAMPOS.forEach(function (chave) {
      var valor = qs.get(chave);
      if (!valor) return;
      try { sessionStorage.setItem(chave, valor); } catch (e) { /* sem storage */ }
    });
  })();

  function utm(chave) {
    var daUrl = new URLSearchParams(window.location.search).get(chave);
    if (daUrl) return daUrl;
    try { return sessionStorage.getItem(chave) || ""; } catch (e) { return ""; }
  }

  function track(evento, dados) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: evento, pagina: CONFIG.pagina }, dados || {}));
  }

  /* =========================================================
     BARRA FIXA DO CELULAR

     Ela só aparece quando o formulário NÃO está à vista. Enquanto ele está
     na tela, a barra seria concorrência dele — dois caminhos para a mesma
     ação, disputando o mesmo polegar.

     O IntersectionObserver observa o cartão do formulário, não a posição de
     rolagem: assim a regra continua valendo se o layout mudar de altura.
     Sem suporte, a barra fica escondida — ela é reforço, não o único
     caminho para o cadastro.
     ========================================================= */
  (function barraFixa() {
    var dock = document.getElementById("dock");
    var alvo = document.getElementById("cardForm");
    if (!dock || !alvo || !("IntersectionObserver" in window)) return;

    dock.hidden = false;

    var obs = new IntersectionObserver(function (entradas) {
      dock.classList.toggle("is-on", !entradas[0].isIntersecting);
    }, { threshold: 0 });

    obs.observe(alvo);

    /* Depois do cadastro a barra não tem mais o que oferecer: o cartão de
       confirmação substitui o formulário, e insistir em "quero o material"
       ali seria pedir de novo o que a pessoa acabou de fazer. */
    window.esconderDock = function () {
      obs.disconnect();
      dock.classList.remove("is-on");
    };
  })();

  /* Cada gancho avisa de ONDE a pessoa voltou para o formulário — é o que
     mostra, depois, qual deles vale a pena manter. */
  Array.prototype.forEach.call(document.querySelectorAll(".js-ancora"), function (a) {
    a.addEventListener("click", function () {
      var local = a.closest("header") ? "header"
                : a.closest(".dock")  ? "barra-fixa"
                : a.closest("#professora") ? "professora"
                : "faixa-final";
      track("clique_ancora", { local: local });
    });
  });

  /* =========================================================
     CONTAGEM PARA AS 19H30
     ========================================================= */
  (function contagem() {
    var box = document.getElementById("countdown");
    if (!box) return;

    var rotulo = box.querySelector(".countdown__label");
    var elH = document.getElementById("cdH");
    var elM = document.getElementById("cdM");
    var elS = document.getElementById("cdS");
    var alvo = new Date(CONFIG.inicio).getTime();

    function dois(n) { return n < 10 ? "0" + n : String(n); }

    function tick() {
      var resta = alvo - Date.now();

      /* Passada a hora, a contagem não vira números negativos nem zera: ela
         sai de cena e o rótulo assume o recado, que é o que importa a partir
         dali ("já começou"). */
      if (resta <= 0) {
        box.classList.add("is-live");
        if (rotulo) rotulo.textContent = "A live já começou — entre agora";
        clearInterval(timer);
        return;
      }

      var seg = Math.floor(resta / 1000);
      if (elH) elH.textContent = dois(Math.floor(seg / 3600));
      if (elM) elM.textContent = dois(Math.floor(seg % 3600 / 60));
      if (elS) elS.textContent = dois(seg % 60);
    }

    /* O intervalo é criado ANTES do primeiro tick: se a página for aberta já
       passada a hora, o tick inicial precisa ter o que limpar. Com a ordem
       invertida ele chamaria clearInterval(undefined) e o relógio seguiria
       rodando mais um segundo à toa. */
    var timer = setInterval(tick, 1000);
    tick();
  })();

  /* =========================================================
     MÁSCARA DO WHATSAPP

     A PixelX aplica a máscara dela no campo .pxa_mask_phone, mas só depois
     do start() async — e se o GTM estiver bloqueado, nunca. Esta máscara é
     a rede de segurança: ela só entra se, no primeiro toque no campo, não
     existir sinal da PixelX. Rodar as duas juntas embaralharia o valor a
     cada tecla.
     ========================================================= */
  (function mascara() {
    if (!telefoneInput) return;

    var ativa = null;   // null = ainda não decidido

    /* Cada faixa acrescenta um separador e nunca mexe nos anteriores: assim o
       número já digitado não se remonta sob o dedo de quem está digitando. */
    function formatar(v) {
      var d = v.replace(/\D/g, "").slice(0, 11);
      if (!d.length)     return "";
      if (d.length <= 2) return "(" + d;
      if (d.length <= 3) return "(" + d.slice(0, 2) + ") " + d.slice(2);
      if (d.length <= 7) return "(" + d.slice(0, 2) + ") " + d.slice(2, 3) + " " + d.slice(3);
      return "(" + d.slice(0, 2) + ") " + d.slice(2, 3) + " " + d.slice(3, 7) + "-" + d.slice(7);
    }

    telefoneInput.addEventListener("input", function () {
      if (ativa === null) {
        ativa = !(window.pixel_x_app && typeof window.pixel_x_app.send_event === "function");
      }
      if (!ativa) return;

      /* Só reescreve quando o cursor está no fim do campo. Editando o meio do
         número, reatribuir o value jogaria o cursor para a ponta a cada
         tecla. */
      var noFim = telefoneInput.selectionStart === telefoneInput.value.length;
      var novo = formatar(telefoneInput.value);
      if (novo === telefoneInput.value || !noFim) return;
      telefoneInput.value = novo;
    });
  })();

  /* =========================================================
     VALIDAÇÃO
     ========================================================= */
  /* A chave do erro é o `name` canônico ("name" | "email" | "phone") e o id
     do input é "lead_" + essa chave. O prefixo mora só aqui: é o único ponto
     que amarra as duas convenções. */
  function campoDe(chave) {
    var alvo = document.getElementById("lead_" + chave);
    return alvo ? alvo.closest(".field") : null;
  }

  function setError(chave, msg) {
    var campo = campoDe(chave);
    var span = document.querySelector('[data-error-for="' + chave + '"]');
    if (campo) campo.classList.add("has-error");
    if (span) span.textContent = msg;
  }

  function clearError(chave) {
    var campo = campoDe(chave);
    var span = document.querySelector('[data-error-for="' + chave + '"]');
    if (campo) campo.classList.remove("has-error");
    if (span) span.textContent = "";
  }

  function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

  /* Nome E sobrenome: duas palavras de 2+ letras. Uma palavra só ("Maria")
     passa na checagem de tamanho mas não é o que o campo pede, e é isso que
     chega torto na planilha e no disparo de e-mail. */
  function isNomeCompleto(v) {
    var partes = v.trim().split(/\s+/).filter(function (p) { return p.length >= 2; });
    return partes.length >= 2;
  }

  /* §7.7 — conta DÍGITOS, não caracteres, e remove o "+55" da máscara pelo
     "+" literal. Remover pelos dígitos seria ambíguo: o DDD 55 existe
     (Santa Maria/RS). */
  function isPhone(v) {
    var d = v.trim().replace(/^\+\s*55\s*/, "").replace(/\D/g, "");
    if (PHONE_MODE === "celular_ou_fixo_br") return d.length === 10 || d.length === 11;
    if (PHONE_MODE === "internacional")      return d.length >= 8 && d.length <= 15;
    return d.length === 11 && d[2] === "9";   // celular_br (padrão)
  }

  /* Normaliza para E.164 brasileiro. Meta e Google casam telefone por E.164;
     sem o código do país, "81999967415" vira "+81999967415" — que é Japão — e
     o match falha. */
  function toE164(v) {
    var d = String(v || "").trim().replace(/^\+\s*55\s*/, "").replace(/\D/g, "");
    if (d.length > 11 && d.indexOf("55") === 0) d = d.slice(2);   // país sem "+"
    return d ? "+55" + d : "";
  }

  function validate() {
    var ok = true;
    var nome  = nomeInput     ? nomeInput.value.trim()     : "";
    var email = emailInput    ? emailInput.value.trim()    : "";
    var tel   = telefoneInput ? telefoneInput.value.trim() : "";

    ["name", "email", "phone"].forEach(clearError);

    if (!isNomeCompleto(nome)) { setError("name", "Informe nome e sobrenome."); ok = false; }
    if (!isEmail(email))       { setError("email", "Informe um e-mail válido."); ok = false; }
    if (!isPhone(tel))         { setError("phone", "Informe seu WhatsApp com DDD."); ok = false; }

    return ok;
  }

  /* =========================================================
     NENHUM EMISSOR DE LEAD AQUI — E ISSO É DE PROPÓSITO (§11-D)

     No Modelo A quem dispara o Lead é a regra do painel, no `submit`. Um
     `pixel_x_app.send_event` aqui seria um SEGUNDO emissor: a Falha B da
     doc, o Lead chegando dobrado no Meta.

     Se algum dia for preciso voltar ao Modelo B, não basta acrescentar a
     chamada: é preciso DESLIGAR antes a regra do painel e cortar a
     propagação na barreira de submit lá embaixo.
     ========================================================= */

  /* =========================================================
     ENTREGA DO PDF

     Um clique sintético num <a download> real (o do cartão), não um link
     criado na hora: assim o arquivo baixado tem o mesmo nome em qualquer
     caminho — automático ou botão apertado na mão.
     ========================================================= */
  var baixado = false;

  function baixarPDF(origem) {
    var link = document.getElementById("okDownload");
    if (!link) return;

    /* O automático só dispara se a pessoa ainda não apertou o botão; o botão
       continua funcionando sempre, para quem quiser o arquivo de novo. */
    if (origem === "auto" && baixado) return;
    baixado = true;

    track("download_material", { origem: origem });

    /* Chamar link.click() de dentro do listener do próprio link entraria em
       recursão: o clique sintético reentra aqui. Por isso o automático usa um
       <a> temporário com o mesmo href e download, e o manual deixa o
       navegador seguir o link nativamente. */
    if (origem !== "auto") return;

    var temp = document.createElement("a");
    temp.href = link.getAttribute("href");
    temp.setAttribute("download", link.getAttribute("download") || "");
    temp.style.display = "none";
    document.body.appendChild(temp);
    temp.click();
    document.body.removeChild(temp);
  }

  /* =========================================================
     TELA DE CONFIRMAÇÃO + CONTAGEM DE 5s
     ========================================================= */
  function mostrarConfirmacao() {
    var cardForm = document.getElementById("cardForm");
    var cardOk   = document.getElementById("cardOk");
    var contador = document.getElementById("okCount");
    var barra    = document.getElementById("okBar");
    var btnLive  = document.getElementById("okLive");
    var btnBaixar= document.getElementById("okDownload");

    if (!cardOk) return;

    /* Link da live: sem URL configurada o botão sai da página inteira, em vez
       de ficar lá prometendo um destino que não existe. */
    if (btnLive) {
      if (CONFIG.youtube) {
        btnLive.href = CONFIG.youtube;
      } else {
        btnLive.remove();
      }
    }

    /* O botão manual e o automático passam pelo mesmo caminho, só mudando a
       origem — é o que mantém o evento de download igual nos dois casos. */
    if (btnBaixar) {
      btnBaixar.addEventListener("click", function () { baixarPDF("botao"); });
    }

    if (cardForm) cardForm.hidden = true;
    cardOk.hidden = false;

    if (typeof window.esconderDock === "function") window.esconderDock();

    /* A barra lê a duração do CSS a partir do mesmo número do CONFIG. */
    if (barra) barra.style.setProperty("--dur", CONFIG.esperaDownload + "s");

    cardOk.scrollIntoView({ behavior: "smooth", block: "center" });

    var resta = CONFIG.esperaDownload;
    if (contador) contador.textContent = String(resta);

    var t = setInterval(function () {
      resta -= 1;
      if (contador) contador.textContent = String(Math.max(resta, 0));

      if (resta <= 0) {
        clearInterval(t);
        baixarPDF("auto");

        var texto = cardOk.querySelector(".ok__texto");
        if (texto) {
          texto.innerHTML = "Download iniciado. Não encontrou o arquivo? " +
                            "Use o botão abaixo.";
        }
      }
    }, 1000);
  }

  /* =========================================================
     ENVIO
     ========================================================= */
  function enviarInscricao() {
    var btn = form.querySelector("button[type='submit']");
    var rotulo = btn ? btn.querySelector("span") : null;
    var textoOriginal = rotulo ? rotulo.textContent : "";

    if (btn) {
      btn.disabled = true;
      if (rotulo) rotulo.textContent = "Enviando...";
    }

    var payload = {
      nome: nomeInput.value.trim(),
      email: emailInput.value.trim(),
      telefone: telefoneInput.value.trim(),
      pagina_url: window.location.href,
      utm_source: utm("utm_source"),
      utm_medium: utm("utm_medium"),
      utm_campaign: utm("utm_campaign"),
      utm_content: utm("utm_content")
    };

    /* O Lead já está a caminho: a regra do painel disparou no `submit`, que
       a barreira deixou propagar. Daqui para baixo é só a nossa parte —
       gravar e entregar o material.

       1. Grava na planilha.
          O no-cors esconde a resposta — é esperado: o Apps Script não devolve
          cabeçalho CORS e uma requisição "normal" seria bloqueada pelo
          navegador antes de chegar lá. Por isso não dá para checar o status;
          quem confirma a gravação é a planilha. */
    fetch(SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    })

      /* 2. Confirma na tela e entrega o material.
            §7.6 — NÃO chamar form.reset() aqui: a PixelX lê os campos no blur
            e o reset pode fazê-la gravar valores vazios.

            A página NÃO navega para lugar nenhum: ela troca o cartão e
            espera 5s antes do download. É a situação confortável do §7.6 —
            o pixel tem todo o tempo de que precisa, sem corrida com um
            redirecionamento. */
      .then(function () {
        track("inscricao_live", { produto: CONFIG.pagina });
        mostrarConfirmacao();
      })

      .catch(function (err) {
        console.error("[Form] Erro ao enviar:", err);
        setError("email", "Erro ao enviar. Tente novamente.");
        if (btn) {
          btn.disabled = false;
          if (rotulo) rotulo.textContent = textoOriginal;
        }
      });
  }

  /* =========================================================
     BARREIRA ÚNICA DE SUBMIT (§7.8)

     Captura no DOCUMENT, em fase de captura: roda SEMPRE antes de qualquer
     listener registrado no <form>, independente de quem registrou primeiro
     (a PixelX registra o dela de dentro de um start() async).

     É este bloco que decide quem vê o `submit`:
     · inválido → o evento morre aqui, a PixelX não vê nada e o Lead não sai
     · válido   → PROPAGA, e a regra do painel dispara o Lead

     O `preventDefault` impede a recarga da página, mas NÃO interrompe a
     propagação: a regra do painel continua recebendo o evento. Trocar por
     `stopImmediatePropagation` no caminho válido zeraria a conversão (§5).
     ========================================================= */
  document.addEventListener("submit", function (e) {
    if (!form || e.target !== form) return;

    e.preventDefault();                 // nunca recarregar a página

    if (!validate()) {
      e.stopImmediatePropagation();     // inválido → nenhum Lead
      return;
    }

    enviarInscricao();
  }, true);

  /* Limpa o erro assim que a pessoa começa a corrigir o campo. As chaves são
     os `name` canônicos, as mesmas que o validate() usa. */
  [["name", nomeInput], ["email", emailInput], ["phone", telefoneInput]]
    .forEach(function (par) {
      if (par[1]) par[1].addEventListener("input", function () { clearError(par[0]); });
    });

})();
