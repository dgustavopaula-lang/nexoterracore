const { consultarConhecimentoInterno } = require("./turing-knowledge");

function resposta(texto, fonte = "turing:publico") {
  return {
    resposta: String(texto).trim(),
    fontes: [fonte],
    dados: null
  };
}

function normalizar(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function tentarCalculo(perguntaOriginal) {
  const p = normalizar(perguntaOriginal)
    .replace(/qual e o resultado de|quanto e|calcule|calcular|resultado de/g, "")
    .replace(/dividido por/g, "/")
    .replace(/vezes/g, "x")
    .replace(/mais/g, "+")
    .replace(/menos/g, "-")
    .replace(/[?!;:]+$/g, "")
    .trim();

  const m = p.match(
    /^(-?\d+(?:[.,]\d+)?)\s*(x|×|\*|\/|\+|-)\s*(-?\d+(?:[.,]\d+)?)$/
  );

  if (!m) return null;

  const a = Number(m[1].replace(",", "."));
  const b = Number(m[3].replace(",", "."));
  const op = m[2];

  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  let r;

  if (op === "x" || op === "×" || op === "*") r = a * b;
  else if (op === "/") {
    if (b === 0) return resposta("Não é possível dividir por zero.", "turing:math");
    r = a / b;
  }
  else if (op === "+") r = a + b;
  else if (op === "-") r = a - b;
  else return null;

  return resposta(
    `${a.toLocaleString("pt-BR")} ${op} ${b.toLocaleString("pt-BR")} = ${r.toLocaleString("pt-BR")}.`,
    "turing:math"
  );
}

function conhecimentoPublicoBasico(perguntaOriginal) {
  const p = normalizar(perguntaOriginal);

  if (p.includes("socrates")) {
    return resposta(
      "Sócrates destacou o diálogo, o questionamento crítico e o exame da própria vida. O método socrático procura chegar a ideias mais claras por meio de perguntas."
    );
  }

  if (p.includes("filosofia")) {
    return resposta(
      "Filosofia é a investigação racional de questões sobre conhecimento, realidade, ética, linguagem, razão e existência."
    );
  }

  if (p.includes("inteligencia artificial") || /\bia\b/.test(p)) {
    return resposta(
      "Inteligência artificial reúne técnicas computacionais capazes de analisar informações, reconhecer padrões e produzir respostas ou decisões."
    );
  }

  if (p.includes("fotossintese")) {
    return resposta(
      "Fotossíntese é o processo pelo qual plantas e outros organismos usam luz para transformar água e dióxido de carbono em energia química, liberando oxigênio."
    );
  }

  if (p.includes("receita") && p.includes("lucro")) {
    return resposta(
      "Receita é o valor obtido pelas vendas ou serviços. Lucro é o que resta da receita depois de descontados custos e despesas."
    );
  }

  if (p.includes("alan turing")) {
    return resposta(
      "Alan Turing foi um matemático e cientista da computação britânico, fundamental para a teoria da computação e para o desenvolvimento inicial da inteligência artificial."
    );
  }

  if (p.includes("custo por hectare") || p.includes("custo por ha")) {
    return resposta(
      "Custo por hectare = custo total da operação ÷ número de hectares. Exemplo: R$ 10.000 em 100 ha corresponde a R$ 100 por hectare.",
      "turing:math"
    );
  }

  if (p.includes("ansiedade")) {
    return resposta(
      "Ansiedade é uma resposta de alerta envolvendo preocupação e tensão. Quando é intensa, persistente ou interfere na rotina, merece avaliação profissional."
    );
  }

  return null;
}

const INSTRUCAO_PUBLICA =
  "Você é Turing, agente público do NexoTerraCore. " +
  "Responda em português, de forma objetiva, em no máximo quatro frases. " +
  "Não invente dados privados, financeiros ou operacionais do usuário. " +
  "Se não souber a resposta, diga isso claramente.";

async function consultarClaude(pergunta) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const model =
    process.env.ANTHROPIC_MODEL || "claude-haiku-4-5-20251001";

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model,
        max_tokens: 300,
        system: INSTRUCAO_PUBLICA,
        messages: [{ role: "user", content: pergunta }]
      })
    });

    if (!r.ok) return null;

    const data = await r.json();
    const texto = data?.content?.[0]?.text;
    if (texto) return resposta(texto.trim(), "turing:claude");
  } catch (_) {}

  return null;
}

async function consultarModelo(pergunta) {
  const claude = await consultarClaude(pergunta);
  if (claude) return claude;

  const apiUrl = process.env.TURING_AI_URL;
  const apiKey = process.env.TURING_AI_KEY;
  const model = process.env.TURING_AI_MODEL;

  if (apiUrl && apiKey && model) {
    try {
      const r = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: INSTRUCAO_PUBLICA },
            { role: "user", content: pergunta }
          ],
          temperature: 0.3,
          max_tokens: 250
        })
      });

      if (r.ok) {
        const data = await r.json();
        const texto =
          data?.choices?.[0]?.message?.content ||
          data?.response ||
          data?.answer;

        if (texto) return resposta(texto, "turing:modelo");
      }
    } catch (_) {}
  }

  const ollamaUrl =
    process.env.OLLAMA_URL ||
    (!process.env.RENDER ? "http://127.0.0.1:11434" : null);

  if (ollamaUrl) {
    try {
      const r = await fetch(`${ollamaUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || "qwen2.5:0.5b",
          stream: false,
          prompt:
            "Você é Turing, agente do NexoTerraCore. Responda em português, de forma curta e objetiva, em no máximo quatro frases.\n\nPergunta: " +
            pergunta
        })
      });

      if (r.ok) {
        const data = await r.json();
        if (data?.response) {
          return resposta(data.response, "turing:ollama");
        }
      }
    } catch (_) {}
  }

  return null;
}


function dataBCB(data) {
  return String(data.getDate()).padStart(2, "0") + "/" +
    String(data.getMonth() + 1).padStart(2, "0") + "/" +
    data.getFullYear();
}

async function consultarSelicBCB() {
  try {
    const fim = new Date();
    const inicio = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);

    const url =
      "https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados" +
      "?formato=json" +
      "&dataInicial=" + encodeURIComponent(dataBCB(inicio)) +
      "&dataFinal=" + encodeURIComponent(dataBCB(fim));

    const r = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000)
    });

    if (!r.ok) return null;

    const dados = await r.json();
    if (!Array.isArray(dados) || !dados.length) return null;

    const ultimo = dados[dados.length - 1];
    const valor = Number(String(ultimo.valor).replace(",", "."));

    if (!Number.isFinite(valor)) return null;

    return resposta(
      `A meta Selic informada pelo Banco Central é ${valor.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })}% ao ano. Referência: ${ultimo.data}.`,
      "bcb:sgs:432"
    );

  } catch (_) {
    return null;
  }
}


async function consultarIPCABCB(perguntaOriginal = "") {
  try {
    const fim = new Date();
    const inicio = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);

    const url =
      "https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados" +
      "?formato=json" +
      "&dataInicial=" + encodeURIComponent(dataBCB(inicio)) +
      "&dataFinal=" + encodeURIComponent(dataBCB(fim));

    const r = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000)
    });

    if (!r.ok) return null;

    const dados = await r.json();
    if (!Array.isArray(dados) || !dados.length) return null;

    const ultimo = dados[dados.length - 1];
    const valor = Number(String(ultimo.valor).replace(",", "."));

    if (!Number.isFinite(valor)) return null;

    const [dia, mes, ano] = String(ultimo.data).split("/");
    const meses = [
      "janeiro", "fevereiro", "março", "abril",
      "maio", "junho", "julho", "agosto",
      "setembro", "outubro", "novembro", "dezembro"
    ];

    const referencia =
      meses[Number(mes) - 1] && ano
        ? `${meses[Number(mes) - 1]} de ${ano}`
        : ultimo.data;

    const percentual = valor.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    const pergunta = normalizar(perguntaOriginal);

    if (pergunta.includes("inflacao")) {
      return resposta(
        `Considerando o IPCA como referência oficial da inflação ao consumidor, o índice de ${referencia} foi ${percentual}% no mês.`,
        "bcb:sgs:433"
      );
    }

    return resposta(
      `O IPCA de ${referencia} foi ${percentual}% no mês.`,
      "bcb:sgs:433"
    );
  } catch (_) {
    return null;
  }
}

async function responderPerguntaPublica(perguntaOriginal) {
  const pergunta = String(perguntaOriginal || "").trim();

  if (!pergunta || pergunta.length > 500) {
    return resposta("Envie uma pergunta entre 1 e 500 caracteres.");
  }

  const normalizada = normalizar(pergunta);

  if (/\b(selic|meta selic)\b/.test(normalizada)) {
    const selic = await consultarSelicBCB();
    if (selic) return selic;
  }

  if (/\b(ipca|inflacao)\b/.test(normalizada)) {
    const ipca = await consultarIPCABCB(pergunta);
    if (ipca) return ipca;
  }

  const calculo = tentarCalculo(pergunta);
  if (calculo) return calculo;

  const conhecimento = consultarConhecimentoInterno(pergunta);
  if (conhecimento) return conhecimento;

  const basico = conhecimentoPublicoBasico(pergunta);
  if (basico) return basico;

  const modelo = await consultarModelo(pergunta);
  if (modelo) return modelo;

  return resposta(
    "Ainda não tenho uma resposta pública confiável para essa pergunta. Tente reformular de maneira mais específica."
  );
}

module.exports = { responderPerguntaPublica };
