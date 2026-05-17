const clientNameInput = document.querySelector("#clientName");
const dealStageInput = document.querySelector("#dealStage");
const meetingTextInput = document.querySelector("#meetingText");
const analyzeButton = document.querySelector("#analyzeButton");
const clearButton = document.querySelector("#clearButton");
const copyButton = document.querySelector("#copyButton");
const startRecordingButton = document.querySelector("#startRecordingButton");
const stopRecordingButton = document.querySelector("#stopRecordingButton");
const recordedAudio = document.querySelector("#recordedAudio");
const audioUpload = document.querySelector("#audioUpload");
const voiceStatus = document.querySelector("#voiceStatus");

const resultTitle = document.querySelector("#resultTitle");
const scoreBadge = document.querySelector("#scoreBadge");
const emptyState = document.querySelector("#emptyState");
const analysisResult = document.querySelector("#analysisResult");
const summaryText = document.querySelector("#summaryText");
const painList = document.querySelector("#painList");
const riskList = document.querySelector("#riskList");
const nextSteps = document.querySelector("#nextSteps");
const salesTip = document.querySelector("#salesTip");
const followUpText = document.querySelector("#followUpText");

let mediaRecorder;
let recordedChunks = [];
let recognition;

const signals = {
  pain: [
    ["tempo", "Processo consome muito tempo"],
    ["demora", "Demora no atendimento ou na decisão"],
    ["lead", "Perda ou má gestão de leads"],
    ["follow", "Follow-up inconsistente"],
    ["controle", "Falta de controle do processo comercial"],
    ["relatorio", "Falta de visibilidade e relatórios"],
    ["equipe", "Dificuldade de acompanhar a equipe"],
    ["manual", "Trabalho manual excessivo"],
    ["custo", "Preocupação com custo ou desperdício"],
    ["venda", "Necessidade de vender mais ou melhor"]
  ],
  risk: [
    ["preco", "Objeção de preço"],
    ["caro", "Cliente pode achar caro"],
    ["orcamento", "Orçamento ainda não validado"],
    ["decisor", "Decisor principal pode não estar na conversa"],
    ["tempo", "Prazo pode virar barreira"],
    ["concorrente", "Existe comparação com concorrente"],
    ["pensar", "Cliente pediu tempo para pensar"],
    ["depois", "Risco de esfriar se não houver próximo passo claro"],
    ["contrato", "Dependência de aprovação ou contrato"]
  ]
};

function normalizeText(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function findMatches(text, type) {
  const normalized = normalizeText(text);
  const matches = signals[type]
    .filter(([word]) => normalized.includes(normalizeText(word)))
    .map(([, label]) => label);

  return [...new Set(matches)].slice(0, 5);
}

function renderList(element, items) {
  element.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    element.appendChild(li);
  });
}

function buildSummary(client, stage, text) {
  const cleanText = text.trim().replace(/\s+/g, " ");
  const preview = cleanText.length > 210 ? `${cleanText.slice(0, 210)}...` : cleanText;
  return `${client} está em etapa de ${stage}. A conversa indica pontos comerciais importantes que precisam virar ação rápida: ${preview}`;
}

function buildScore(text, pains, risks) {
  let score = 6.5;
  if (pains.length >= 2) score += 1;
  if (text.length > 500) score += 0.7;
  if (risks.length >= 3) score -= 0.9;
  if (normalizeText(text).includes("proxima reuniao") || normalizeText(text).includes("proximo passo")) score += 0.8;
  return Math.max(4.8, Math.min(9.4, score)).toFixed(1);
}

function buildNextSteps(client, risks) {
  const steps = [
    `Enviar um follow-up para ${client} ainda hoje com os pontos combinados.`,
    "Confirmar quem decide, prazo de decisão e critério principal de compra.",
    "Apresentar a solução conectada diretamente à dor mais forte identificada."
  ];

  if (risks.some((risk) => risk.includes("preço") || risk.includes("caro"))) {
    steps.push("Reforçar ROI antes de negociar desconto.");
  }

  if (risks.some((risk) => risk.includes("Decisor"))) {
    steps.push("Pedir uma conversa com o decisor final antes de enviar proposta fechada.");
  }

  return steps;
}

function buildTip(pains, risks) {
  if (risks.some((risk) => risk.includes("preço") || risk.includes("caro"))) {
    return "Antes de falar preço de novo, traduza a dor em dinheiro, tempo perdido ou oportunidade desperdiçada. O cliente precisa enxergar custo de não resolver.";
  }

  if (pains.some((pain) => pain.includes("Follow-up"))) {
    return "Use o follow-up como avanço de venda: confirme dor, impacto e próximo compromisso com data.";
  }

  return "Na próxima conversa, faça perguntas mais específicas sobre impacto financeiro, urgência e processo de decisão.";
}

function buildFollowUp(client, pains, nextStepItems) {
  const mainPain = pains[0] || "melhorar o processo comercial";
  return `Olá, ${client}.\n\nObrigado pela conversa de hoje. Pelo que entendi, o ponto principal é ${mainPain.toLowerCase()}.\n\nComo próximo passo, sugiro avançarmos com:\n1. ${nextStepItems[0]}\n2. ${nextStepItems[1]}\n\nAcredito que o maior ganho está em transformar a reunião em ações claras para não deixar a oportunidade esfriar.\n\nPodemos marcar a próxima conversa?`;
}

function analyzeMeeting() {
  const client = clientNameInput.value.trim() || "Cliente";
  const stage = dealStageInput.value;
  const text = meetingTextInput.value.trim();

  if (!text) {
    meetingTextInput.focus();
    meetingTextInput.placeholder = "Cole algum texto da reunião para analisar.";
    return;
  }

  const pains = findMatches(text, "pain");
  const risks = findMatches(text, "risk");
  const finalPains = pains.length ? pains : ["Dor principal ainda precisa ser investigada melhor"];
  const finalRisks = risks.length ? risks : ["Nenhuma objeção clara encontrada no texto"];
  const stepItems = buildNextSteps(client, finalRisks);
  const score = buildScore(text, finalPains, finalRisks);

  resultTitle.textContent = client;
  scoreBadge.textContent = `${score}/10`;
  summaryText.textContent = buildSummary(client, stage, text);
  renderList(painList, finalPains);
  renderList(riskList, finalRisks);
  renderList(nextSteps, stepItems);
  salesTip.textContent = buildTip(finalPains, finalRisks);
  followUpText.value = buildFollowUp(client, finalPains, stepItems);

  emptyState.hidden = true;
  analysisResult.hidden = false;
}

function appendTranscript(text) {
  const currentText = meetingTextInput.value.trim();
  meetingTextInput.value = currentText ? `${currentText}\n${text}` : text;
}

function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    voiceStatus.textContent = "Seu navegador grava o áudio, mas não oferece transcrição ao vivo. Use Chrome para tentar transcrever.";
    return null;
  }

  const speechRecognition = new SpeechRecognition();
  speechRecognition.lang = "pt-BR";
  speechRecognition.continuous = true;
  speechRecognition.interimResults = true;

  let finalText = "";

  speechRecognition.onresult = (event) => {
    let interimText = "";

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const transcript = event.results[index][0].transcript;

      if (event.results[index].isFinal) {
        finalText += `${transcript.trim()} `;
      } else {
        interimText += transcript;
      }
    }

    if (finalText) {
      appendTranscript(finalText.trim());
      finalText = "";
    }

    if (interimText) {
      voiceStatus.textContent = `Ouvindo: ${interimText.trim()}`;
    }
  };

  speechRecognition.onerror = () => {
    voiceStatus.textContent = "A transcrição ao vivo falhou, mas a gravação pode continuar.";
  };

  speechRecognition.onend = () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      speechRecognition.start();
    }
  };

  return speechRecognition;
}

async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(stream);

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    mediaRecorder.onstop = () => {
      const audioBlob = new Blob(recordedChunks, { type: "audio/webm" });
      recordedAudio.src = URL.createObjectURL(audioBlob);
      recordedAudio.hidden = false;
      stream.getTracks().forEach((track) => track.stop());
      voiceStatus.textContent = "Gravação finalizada. Agora clique em analisar reunião.";
    };

    mediaRecorder.start();
    recognition = setupSpeechRecognition();
    if (recognition) recognition.start();

    startRecordingButton.disabled = true;
    stopRecordingButton.disabled = false;
    voiceStatus.textContent = "Gravando. Fale normalmente perto do microfone.";
  } catch (error) {
    voiceStatus.textContent = "Não consegui acessar o microfone. Verifique a permissão do navegador.";
  }
}

function stopRecording() {
  if (recognition) {
    recognition.stop();
  }

  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
  }

  startRecordingButton.disabled = false;
  stopRecordingButton.disabled = true;
}

function handleAudioUpload() {
  const file = audioUpload.files[0];
  if (!file) return;

  recordedAudio.src = URL.createObjectURL(file);
  recordedAudio.hidden = false;
  voiceStatus.textContent = "Áudio carregado. Nesta versão, o upload permite ouvir; a transcrição automática do arquivo entra no próximo passo com IA.";
}

function clearForm() {
  clientNameInput.value = "";
  meetingTextInput.value = "";
  dealStageInput.value = "primeiro contato";
  resultTitle.textContent = "Aguardando reunião";
  scoreBadge.textContent = "--/10";
  emptyState.hidden = false;
  analysisResult.hidden = true;
  recordedAudio.hidden = true;
  recordedAudio.removeAttribute("src");
  audioUpload.value = "";
  voiceStatus.textContent = "Use no Chrome para gravar e tentar transcrever ao vivo.";
}

async function copyFollowUp() {
  if (!followUpText.value) return;
  await navigator.clipboard.writeText(followUpText.value);
  copyButton.textContent = "Copiado";
  setTimeout(() => {
    copyButton.textContent = "Copiar follow-up";
  }, 1600);
}

analyzeButton.addEventListener("click", analyzeMeeting);
clearButton.addEventListener("click", clearForm);
copyButton.addEventListener("click", copyFollowUp);
startRecordingButton.addEventListener("click", startRecording);
stopRecordingButton.addEventListener("click", stopRecording);
audioUpload.addEventListener("change", handleAudioUpload);
