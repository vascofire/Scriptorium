import type { ActiveSpecialistKind, QualityPassId } from '../utils/journeyEngine';

export interface StationPedagogyItem {
  purposePt: string;
  purposeEn: string;
  whyMattersPt: string;
  whyMattersEn: string;
  techniqueBehindPt?: string;
  techniqueBehindEn?: string;
  weakExamplePt?: string;
  strongExamplePt?: string;
  weakExampleEn?: string;
  strongExampleEn?: string;
  templatePt?: string;
  templateEn?: string;
}

export const STATION_PEDAGOGY: Record<string, StationPedagogyItem> = {
  'estacao-0': {
    purposePt: 'Confirmar que tipo de documento vais entregar e qual é o teu ponto de partida real.',
    purposeEn: 'Confirm what document you are submitting and where you are starting from.',
    whyMattersPt: 'Um artigo de revisão, um projeto e uma monografia pedem capítulos e rigores diferentes. Escolher certo logo no início poupa retrabalho.',
    whyMattersEn: 'A review paper, proposal, and thesis need different chapters. Setting this early avoids rewriting later.',
    weakExamplePt: 'Começar a escrever sem saber se a entrega pede recolha de dados ou só revisão bibliográfica.',
    strongExamplePt: 'Definir primeiro “Artigo de revisão (só estudos publicados)” e “Tenho uma ideia vaga” — o mapa adapta-se ao teu caso.',
    weakExampleEn: 'Starting to draft without knowing whether your submission expects fieldwork or a literature review.',
    strongExampleEn: 'Choosing “Literature review” and “I have a rough idea” first so the journey adapts to your real goal.',
    templatePt: 'Vou entregar [tipo de trabalho] sobre [área de interesse] e hoje estou em [sem tema / ideia vaga / tema aprovado].',
    templateEn: 'I am submitting a [document type] on [area of interest] and today I am at [no topic / rough idea / approved topic].',
  },
  'estacao-1': {
    purposePt: 'Transformar um assunto amplo numa ideia concreta, com problema claro e pergunta de partida.',
    purposeEn: 'Turn a broad topic into a concrete issue with a clear research question.',
    whyMattersPt: 'A banca avalia primeiro se sabes exatamente o que estás a tentar descobrir. Temas vagos geram textos soltos e difíceis de defender.',
    whyMattersEn: 'Reviewers check first whether you know exactly what you are asking. Broad topics produce unfocused writing.',
    techniqueBehindPt: 'Delimitação temática (O quê / Quem / Onde / Quando), teste de viabilidade e critérios PICO/PCC quando aplicáveis.',
    techniqueBehindEn: 'Topic delimitation (What / Who / Where / When), feasibility checks, and PICO/PCC framing when relevant.',
    weakExamplePt: '“Educação digital na sociedade atual.” (Grande demais — não dá para provar nem concluir.)',
    strongExamplePt: '“Assiduidade e uso de plataformas digitais em alunos do ensino secundário numa escola pública (2024–2025).”',
    weakExampleEn: '“Digital education in modern society.” (Too broad to answer rigorously.)',
    strongExampleEn: '“Attendance and digital platform use among public high-school students in 2024–2025.”',
    templatePt: 'Em que medida [fator/ação] influencia [resultado observado] em [grupo/contexto] durante [período]?',
    templateEn: 'To what extent does [factor/action] influence [observed outcome] among [group/setting] during [period]?',
  },
  'estacao-2': {
    purposePt: 'Escrever o que pretendes alcançar (Objetivo Geral), dividir em 2 a 4 passos (Específicos) e definir hipótese se o método pedir.',
    purposeEn: 'State your main goal, break it into 2–4 concrete steps, and add a hypothesis when your method requires it.',
    whyMattersPt: 'Os objetivos são a promessa do teu trabalho. Na defesa, a banca vai comparar cada objetivo com o que apresentaste nos resultados.',
    whyMattersEn: 'Objectives are your promise to the reader. During defense, the jury checks whether results match every goal.',
    techniqueBehindPt: 'Taxonomia de Bloom (verbos mensuráveis) e amarração Pergunta → Objetivo → Método → Resultado.',
    techniqueBehindEn: 'Bloom-style measurable verbs and Question → Objective → Method → Result alignment.',
    weakExamplePt: '“Entender os problemas do transporte urbano e saber mais sobre os utentes.” (Verbos vagos e imensuráveis.)',
    strongExamplePt: '“Avaliar a perceção de pontualidade do transporte coletivo urbano. Específicos: (1) mapear linhas críticas; (2) aplicar inquérito a passageiros; (3) comparar causas de atraso.”',
    weakExampleEn: '“Understand urban transit problems and learn about riders.” (Vague verbs.)',
    strongExampleEn: '“Evaluate perceived punctuality of public transit. Specific: (1) map peak corridors; (2) survey riders; (3) compare delay causes.”',
    templatePt: 'Objetivo geral: [Verbo mensurável] + [o quê] + [em quem/onde].',
    templateEn: 'Main objective: [Measurable verb] + [what] + [among whom/where].',
  },
  'estacao-3': {
    purposePt: 'Decidir como vais obter as respostas e gerar um esqueleto de capítulos pronto no editor.',
    purposeEn: 'Choose how you will gather answers and generate a ready chapter outline in the editor.',
    whyMattersPt: 'Escrever fica muito mais leve quando o documento já tem as gavetas certas (Introdução, Teoria, Método, Resultados, Conclusão).',
    whyMattersEn: 'Writing is far easier once every chapter already has its dedicated slot in the editor.',
    techniqueBehindPt: 'Desenho metodológico, estruturação retórica (esquemas clássicos/IMRaD) e instrumentos de recolha.',
    techniqueBehindEn: 'Research design, rhetorical structure (classical/IMRaD), and data collection instruments.',
    weakExamplePt: '“Vou pesquisar na internet e depois vejo que capítulos faço.” (Sem método nem mapa.)',
    strongExamplePt: '“Vou aplicar um questionário breve a 60 estudantes, analisar frequências e seguir o esqueleto Introdução → Revisão → Método → Resultados → Conclusão.”',
    weakExampleEn: '“I will search online and figure out the chapters later.” (No plan or structure.)',
    strongExampleEn: '“I will survey 60 students, summarize trends, and follow Introduction → Review → Method → Results → Conclusion.”',
    templatePt: 'Para responder à pergunta, vou [ler estudos / aplicar questionário / entrevistar / analisar dados existentes] junto de [fonte/grupo] e organizar o texto em [estrutura].',
    templateEn: 'To answer the question, I will [review studies / run a survey / interview / analyze existing data] with [source/group] organized as [outline].',
  },
  'estacao-4': {
    purposePt: 'Escrever um parágrafo de cada vez com especialistas que aparecem só na secção em que o cursor está.',
    purposeEn: 'Draft one paragraph at a time with specialists activated only for the section at your cursor.',
    whyMattersPt: 'Evita a paralisia da página em branco e mantém cada secção a cumprir exatamente o papel que a banca espera.',
    whyMattersEn: 'Removes blank-page paralysis and keeps every section focused on what readers expect.',
    techniqueBehindPt: 'Modelo CARS (Introdução), estrutura TSAC de parágrafo, argumentação Walton/Toulmin e síntese de Resumo.',
    techniqueBehindEn: 'CARS moves (Introduction), TSAC paragraph structure, Walton/Toulmin argumentation, and structured abstract moves.',
    weakExamplePt: 'Misturar opinião pessoal, dados soltos e conclusões finais no mesmo parágrafo.',
    strongExamplePt: 'Um parágrafo focado: ideia central clara → prova ou autor que sustenta → frase de fecho ligada ao tema.',
    weakExampleEn: 'Mixing personal opinion, raw stats, and final conclusions inside one paragraph.',
    strongExampleEn: 'One focused paragraph: clear main idea → supporting evidence or author → closing link to your topic.',
    templatePt: '[Ideia central do parágrafo]. Segundo [Autor, ano / dados observados], [evidência]. Assim, [ligação ao problema estudado].',
    templateEn: '[Main paragraph idea]. According to [Author, year / data], [evidence]. Therefore, [link to research question].',
  },
  'estacao-5': {
    purposePt: 'Rever o trabalho inteiro em 4 voltas curtas e independentes, sem te perderes num muro de alertas.',
    purposeEn: 'Review the whole work in 4 short, independent passes instead of facing a wall of alerts.',
    whyMattersPt: 'Os erros mais graves raramente são vírgulas: são objetivos esquecidos, citações sem referência ou frases impossíveis de ler.',
    whyMattersEn: 'The costliest mistakes are rarely typos: they are forgotten objectives, missing references, or unreadable sentences.',
    techniqueBehindPt: 'Auditoria cruzada Pergunta ↔ Objetivo ↔ Resultado, verificação normativa e leitura de rigor/concisão.',
    techniqueBehindEn: 'Cross-section alignment checks, referencing audits, and clarity/rigour editing.',
    weakExamplePt: 'Tentar corrigir vírgulas, normas, coerência e fontes tudo de uma só vez no último dia.',
    strongExamplePt: 'Fazer 4 voltas separadas: (1) coerência geral, (2) citações/fontes, (3) clareza e tom, (4) apresentação e normas.',
    weakExampleEn: 'Trying to fix commas, citations, coherence, and formatting all at once on the final night.',
    strongExampleEn: 'Running 4 separate passes: (1) coherence, (2) sources, (3) clarity & tone, (4) formatting & standards.',
    templatePt: 'Na volta [1–4], confirmo se [critério principal] está completo antes de passar à volta seguinte.',
    templateEn: 'In pass [1–4], I confirm [key check] is clean before moving to the next pass.',
  },
  'estacao-6': {
    purposePt: 'Dominar o próprio trabalho, preparar a apresentação e antecipar perguntas da banca sem ansiedade.',
    purposeEn: 'Master your own work, prepare slides, and anticipate jury questions calmly.',
    whyMattersPt: 'Uma defesa sólida vem de conheceres bem as tuas escolhas e limitações — não de decorar um texto inteiro palavra por palavra.',
    whyMattersEn: 'A strong defense comes from owning your choices and limits — not from memorizing prose word for word.',
    techniqueBehindPt: 'Síntese oral executiva, gestão de tempo por slide e antecipação estruturada de perguntas críticas.',
    techniqueBehindEn: 'Executive oral synthesis, per-slide pacing, and structured anticipation of jury questions.',
    weakExamplePt: 'Ler slides cheios de texto e ficar na defensiva quando o júri aponta uma limitação.',
    strongExamplePt: 'Slides com tópicos curtos, fala em 1 minuto fluente e resposta calma: “Essa limitação está prevista no recorte e abre caminho para…”',
    weakExampleEn: 'Reading dense slides aloud and getting defensive when reviewers mention a limitation.',
    strongExampleEn: 'Crisp bullet slides, a confident 1-minute summary, and calm replies: “That boundary was intentional and suggests a next step…”',
    templatePt: 'Em 1 minuto: estudei [problema] para responder a [pergunta] usando [método]; descobri [achado] e reconheço como limite [limitação].',
    templateEn: 'In 1 minute: I studied [problem] to answer [question] using [method]; I found [key result] and note [limitation].',
  },
  leituras: {
    purposePt: 'Guardar autores, resumir com as tuas próprias palavras e inserir citações corretamente enquanto escreves.',
    purposeEn: 'Save authors, summarize in your own words, and insert formatted citations as you write.',
    whyMattersPt: 'Separar o que leste (ideias com as tuas palavras) do texto do autor evita plágio acidental e poupa horas na lista de referências.',
    whyMattersEn: 'Separating notes in your own words from source quotes prevents accidental plagiarism and speeds up referencing.',
    weakExamplePt: 'Má paráfrase: trocar apenas 2 palavras da frase original do autor e omitir a referência.',
    strongExamplePt: 'Boa paráfrase: explicar a ideia principal com estrutura própria, terminologia simples e indicar (Autor, ano).',
    weakExampleEn: 'Weak paraphrase: swapping two synonyms while keeping the original sentence structure without citation.',
    strongExampleEn: 'Strong paraphrase: restating the core idea in your own structure and citing (Author, year).',
    templatePt: 'De acordo com [Autor, ano], [ideia reescrita com as tuas palavras], o que ajuda a compreender [relação com o teu tema].',
    templateEn: 'According to [Author, year], [idea restated in your own words], which helps clarify [link to your topic].',
  },
};

export interface SectionWritingRecipe {
  titlePt: string;
  titleEn: string;
  goalPt: string;
  goalEn: string;
  movesPt: string[];
  movesEn: string[];
  startersPt: string[];
  startersEn: string[];
  weakPt: string;
  strongPt: string;
  weakEn: string;
  strongEn: string;
}

export const SECTION_RECIPES: Record<ActiveSpecialistKind, SectionWritingRecipe> = {
  resumo: {
    titlePt: 'Assistente de Resumo',
    titleEn: 'Abstract Specialist',
    goalPt: 'Um parágrafo autónomo (150–250 palavras) que permite ao leitor perceber todo o trabalho sem abrir os capítulos.',
    goalEn: 'One standalone paragraph (150–250 words) summarizing the entire study without opening the chapters.',
    movesPt: [
      '1–2 frases com o contexto e o objetivo principal.',
      'Como o estudo foi feito (abordagem, amostra ou fontes).',
      'Os resultados mais claros (sem citar tabelas ou referências).',
      'Conclusão direta + 3 a 5 palavras-chave no final.',
    ],
    movesEn: [
      '1–2 sentences with context and main objective.',
      'How the study was conducted (design, sample, or sources).',
      'Clearest findings (no tables or citations).',
      'Direct conclusion + 3 to 5 keywords at the end.',
    ],
    startersPt: [
      'Este estudo tem como objetivo analisar…',
      'Para responder a esta questão, recorreu-se a…',
      'Os resultados indicam que…',
      'Conclui-se que…, contribuindo para…',
    ],
    startersEn: [
      'This study aims to examine…',
      'To answer this question, we conducted…',
      'Findings indicate that…',
      'In conclusion,…, offering practical value for…',
    ],
    weakPt: '“Neste trabalho falamos sobre saúde nas escolas e mostramos vários gráficos interessantes no capítulo 3.”',
    strongPt: '“Este estudo analisa a perceção de alunos do ensino secundário sobre literacia em saúde. Aplicou-se um questionário a 120 estudantes. Os resultados mostram lacunas em prevenção básica e sugerem oficinas práticas regulares. Palavras-chave: Saúde escolar; Prevenção; Estudantes.”',
    weakEn: '“This paper talks about school health and shows interesting charts in chapter 3.”',
    strongEn: '“This study examines health literacy among 120 high-school students using a structured survey. Results highlight gaps in basic prevention and support regular practical workshops. Keywords: School health; Prevention; Students.”',
  },
  introducao: {
    titlePt: 'Especialista de Introdução',
    titleEn: 'Introduction Specialist',
    goalPt: 'Apresentar o assunto, mostrar o problema real, declarar a pergunta/objetivo e guiar o leitor pelo resto do texto.',
    goalEn: 'Frame the topic, highlight the real gap, state your question/goal, and preview the paper structure.',
    movesPt: [
      'Contextualizar o tema do mais amplo para o específico.',
      'Explicar que problema ou lacuna ainda precisa de resposta.',
      'Declarar claramente a pergunta de partida e os objetivos.',
      'Fechar indicando como os capítulos estão organizados.',
    ],
    movesEn: [
      'Introduce the topic from broad context to specific focus.',
      'Explain the problem or gap needing attention.',
      'State the research question and objectives clearly.',
      'Close by briefly outlining the chapters ahead.',
    ],
    startersPt: [
      'Nos últimos anos, tem-se observado…',
      'Apesar dos avanços registados, permanece pouco claro…',
      'Diante deste cenário, o presente trabalho procura responder…',
      'Para além desta introdução, o texto organiza-se em…',
    ],
    startersEn: [
      'In recent years, there has been growing attention to…',
      'Despite earlier progress, it remains unclear how…',
      'Against this background, this study seeks to answer…',
      'Following this introduction, the paper is structured into…',
    ],
    weakPt: '“Desde o início da humanidade as pessoas comunicam. Neste trabalho vou falar de redes sociais.”',
    strongPt: '“O uso diário de plataformas digitais alterou as rotinas de estudo. Contudo, falta evidência local sobre como estas ferramentas afetam a assiduidade. Este estudo analisa essa relação em escolas públicas através de inquérito e apresenta recomendações práticas.”',
    weakEn: '“Since the dawn of time humans communicate. Here I talk about social media.”',
    strongEn: '“Daily use of digital platforms reshaped study routines, yet local evidence on attendance remains scarce. This study investigates that link across public schools and outlines practical guidance.”',
  },
  referencial: {
    titlePt: 'Especialista de Revisão / Teoria',
    titleEn: 'Literature Review Specialist',
    goalPt: 'Comparar autores e conceitos em vez de fazer uma lista solta de resumos um atrás do outro.',
    goalEn: 'Synthesize and compare authors rather than listing isolated summaries one after another.',
    movesPt: [
      'Definir os conceitos-chave do teu tema.',
      'Agrupar autores por ideia (quem concorda, quem diverge).',
      'Apontar o que os estudos anteriores ainda não resolveram.',
      'Ligar explicitamente a teoria ao teu problema.',
    ],
    movesEn: [
      'Define the core concepts in your topic.',
      'Group authors by theme (agreements vs. contrasts).',
      'Point out what prior studies still leave open.',
      'Link theory explicitly back to your research problem.',
    ],
    startersPt: [
      'Para compreender este fenómeno, convém distinguir…',
      'Enquanto Autor A (ano) destaca…, Autor B (ano) salienta…',
      'Em síntese, a literatura revista converge em…, mas carece de…',
    ],
    startersEn: [
      'To understand this issue, it helps to distinguish…',
      'While Author A (year) emphasizes…, Author B (year) argues…',
      'Taken together, prior studies agree on…, yet rarely address…',
    ],
    weakPt: '“Silva disse X. Depois Costa disse Y. Depois Pereira disse Z.”',
    strongPt: '“Tanto Silva (2020) como Costa (2021) associam a sobrecarga laboral à rotatividade; porém, Pereira (2022) mostra que o apoio da chefia atenua este efeito.”',
    weakEn: '“Smith said X. Then Jones said Y. Then Brown said Z.”',
    strongEn: '“Both Smith (2020) and Jones (2021) link workload to turnover; however, Brown (2022) shows team support softens that effect.”',
  },
  metodologia: {
    titlePt: 'Especialista de Metodologia',
    titleEn: 'Methodology Specialist',
    goalPt: 'Descrever o caminho seguido com clareza suficiente para que outra pessoa consiga repetir o estudo.',
    goalEn: 'Explain your steps clearly enough that another researcher could repeat the study.',
    movesPt: [
      'Indicar o tipo de abordagem e justificar a escolha.',
      'Explicar quem/quais fontes entraram (critérios e tamanho).',
      'Descrever o instrumento usado (ex.: questionário, guião, grelha).',
      'Explicar como analisaste os dados e os cuidados éticos.',
    ],
    movesEn: [
      'State your research approach and why it fits.',
      'Describe participants or sources (criteria and size).',
      'Detail your instrument (survey, guide, coding sheet).',
      'Explain data analysis steps and ethical safeguards.',
    ],
    startersPt: [
      'Optou-se por uma abordagem…, uma vez que permite…',
      'A amostra / corpus inclui…, selecionados segundo os critérios…',
      'Os dados foram tratados mediante… e garantiram-se princípios de confidencialidade.',
    ],
    startersEn: [
      'A … approach was chosen because it allows us to…',
      'The sample / corpus includes…, selected using the criteria…',
      'Data were analyzed through… with full confidentiality safeguards.',
    ],
    weakPt: '“Fiz algumas entrevistas e li coisas na internet para chegar às conclusões.”',
    strongPt: '“Realizou-se um estudo qualitativo com entrevistas semiestruturadas a 10 profissionais selecionados por experiência superior a 2 anos, analisadas por categorias temáticas com anonimização dos participantes.”',
    weakEn: '“I ran a few interviews and read things online to reach conclusions.”',
    strongEn: '“We conducted a qualitative study with semi-structured interviews across 10 experienced practitioners, analyzed thematically with full anonymization.”',
  },
  resultados: {
    titlePt: 'Especialista de Resultados',
    titleEn: 'Results Specialist',
    goalPt: 'Apresentar os factos e dados encontrados de forma fiel, organizados pelos objetivos — sem interpretar demais antes da hora.',
    goalEn: 'Present observed findings clearly, organized by objective — without over-interpreting yet.',
    movesPt: [
      'Agrupar os achados na ordem dos Objetivos Específicos.',
      'Referir tabelas, figuras ou excertos reais.',
      'Destacar padrões principais e exceções relevantes.',
    ],
    movesEn: [
      'Group findings in the order of your Specific Objectives.',
      'Refer accurately to tables, charts, or quotes.',
      'Highlight main patterns alongside notable exceptions.',
    ],
    startersPt: [
      'Relativamente ao primeiro objetivo, observou-se que…',
      'Conforme ilustra a Tabela X, a maioria dos participantes…',
      'Em contraste com a tendência geral, verificou-se que…',
    ],
    startersEn: [
      'Regarding the first objective, data show that…',
      'As illustrated in Table X, most participants…',
      'By contrast with the overall pattern,…',
    ],
    weakPt: '“Os resultados foram ótimos e provam sem dúvida que a nossa ideia é perfeita.”',
    strongPt: '“Dos 80 respondentes, 68% indicaram atrasos frequentes nos horários de ponta (Tabela 2), enquanto apenas 12% relataram insatisfação nos períodos noturnos.”',
    weakEn: '“Results were great and prove beyond doubt our idea is perfect.”',
    strongEn: '“Of 80 respondents, 68% reported frequent peak-hour delays (Table 2), compared with 12% off-peak.”',
  },
  discussao: {
    titlePt: 'Especialista de Discussão',
    titleEn: 'Discussion Specialist',
    goalPt: 'Explicar o que os resultados significam, compará-los com a literatura e assumir limitações com transparência.',
    goalEn: 'Interpret what the results mean, compare with prior literature, and state limitations candidly.',
    movesPt: [
      'Responder ao que os teus achados significam para a pergunta.',
      'Confrontar com os autores da revisão teórica.',
      'Explicar limitações reais do estudo sem as esconder.',
    ],
    movesEn: [
      'Explain what the findings mean for your question.',
      'Compare them directly with earlier authors.',
      'Acknowledge honest study limitations openly.',
    ],
    startersPt: [
      'Este resultado converge com o descrito por…, sugerindo que…',
      'Diferentemente de estudos anteriores, no contexto analisado observou-se…',
      'Importa reconhecer como limitação…, o que recomenda cautela ao generalizar.',
    ],
    startersEn: [
      'This finding aligns with…, suggesting that…',
      'Unlike earlier studies, our setting revealed…',
      'A key limitation to note is…, so generalizations should remain cautious.',
    ],
    weakPt: '“Repetindo a secção anterior, 68% disseram que há atrasos.”',
    strongPt: '“A elevada perceção de atrasos (68%) corrobora Author (2021) sobre falhas de priorização viária. Ainda assim, como a amostra se concentrou numa única linha, estudos futuros devem ampliar o recorte.”',
    weakEn: '“Repeating the previous section, 68% reported delays.”',
    strongEn: '“The 68% delay rate echoes Author (2021) on bus-lane bottlenecks. Still, because sampling covered one corridor, broader studies are needed.”',
  },
  conclusao: {
    titlePt: 'Especialista de Conclusão',
    titleEn: 'Conclusion Specialist',
    goalPt: 'Responder diretamente à Pergunta de Partida e fechar o ciclo — sem trazer dados ou citações inéditas.',
    goalEn: 'Answer your research question directly and close the arc — without introducing new data.',
    movesPt: [
      'Retomar brevemente a pergunta e dizer se os objetivos foram cumpridos.',
      'Sintetizar a principal contribuição do trabalho.',
      'Deixar 1–2 recomendações práticas ou pistas futuras.',
    ],
    movesEn: [
      'Revisit the question and confirm objectives were met.',
      'Synthesize the main contribution.',
      'Offer 1–2 practical recommendations or future directions.',
    ],
    startersPt: [
      'Em resposta à pergunta inicial, conclui-se que…',
      'Os objetivos propostos foram alcançados ao evidenciar…',
      'Para trabalhos futuros, recomenda-se explorar…',
    ],
    startersEn: [
      'In response to the initial question, this study concludes that…',
      'The stated objectives were achieved by demonstrating…',
      'Future research should explore…',
    ],
    weakPt: '“Em conclusão, foi muito bom fazer este trabalho e aprendemos muito sobre o tema.”',
    strongPt: '“Conclui-se que a combinação de corredores exclusivos e informação em tempo real reduz a perceção de espera. Embora o alcance seja local, os resultados oferecem critérios úteis para planeamento futuro.”',
    weakEn: '“In conclusion, it was great doing this project and we learned a lot.”',
    strongEn: '“In conclusion, pairing dedicated lanes with live arrival alerts lowers perceived wait times. While scoped locally, these findings inform future transit planning.”',
  },
};

export interface QualityPassDescriptor {
  id: QualityPassId;
  order: number;
  labelPt: string;
  labelEn: string;
  descPt: string;
  descEn: string;
}

export const QUALITY_PASSES: QualityPassDescriptor[] = [
  {
    id: 'coerencia',
    order: 1,
    labelPt: 'Coerência',
    labelEn: 'Coherence',
    descPt: 'Pergunta, objetivos, resultados e conclusão contam a mesma história?',
    descEn: 'Do your question, goals, results, and conclusion tell one story?',
  },
  {
    id: 'fontes',
    order: 2,
    labelPt: 'Fontes',
    labelEn: 'Sources',
    descPt: 'Todas as citações têm referência e não há afirmações soltas?',
    descEn: 'Does every citation match a reference with honest attribution?',
  },
  {
    id: 'clareza',
    order: 3,
    labelPt: 'Clareza & Tom',
    labelEn: 'Clarity & Tone',
    descPt: 'Frases diretas, sem repetições, informalidades ou excesso de certeza.',
    descEn: 'Clear sentences without repetition, slang, or overclaiming.',
  },
  {
    id: 'normas',
    order: 4,
    labelPt: 'Normas & Entrega',
    labelEn: 'Standards',
    descPt: 'Resumo, siglas, tabelas, apêndices e checklist final prontos.',
    descEn: 'Abstract, acronyms, tables, appendices, and final checklist ready.',
  },
];

export const STUDY_METHOD_TIPS = [
  {
    id: 'elevador',
    titlePt: '1. Resumo em 1 minuto (sem ler)',
    titleEn: '1. One-minute summary (no notes)',
    bodyPt: 'Explica em voz alta: qual foi o problema, que pergunta quiseste responder, como investigaste e qual foi a principal descoberta.',
    bodyEn: 'Explain aloud: what the problem was, your question, how you studied it, and your strongest finding.',
  },
  {
    id: 'fichas',
    titlePt: '2. Estuda em 5 blocos curtos',
    titleEn: '2. Study in 5 short blocks',
    bodyPt: 'Não tentes decorar capítulos inteiros. Usa as 5 fichas abaixo para fixar só as ideias que sustentam a tua história.',
    bodyEn: 'Do not memorize chapters verbatim. Use the 5 cards below to anchor the core spine of your defense.',
  },
  {
    id: 'frageis',
    titlePt: '3. Prepara os pontos frágeis primeiro',
    titleEn: '3. Tackle fragile points first',
    bodyPt: 'Antes da banca encontrar uma lacuna, reconhece-a tu com calma e explica o que era possível dentro do teu prazo.',
    bodyEn: 'Acknowledge realistic limitations calmly before the jury raises them.',
  },
  {
    id: 'ensaio',
    titlePt: '4. Ensaia em voz alta com relógio',
    titleEn: '4. Rehearse aloud on a timer',
    bodyPt: 'Faz pelo menos 2 passagens completas usando o temporizador dos slides abaixo — fala para pessoas, não para o ecrã.',
    bodyEn: 'Run at least 2 full timed rehearsals using the slide timer below — speak to people, not the screen.',
  },
];

export interface VerbLadderLevel {
  id: 'descrever' | 'analisar' | 'avaliar';
  levelLabelPt: string;
  levelLabelEn: string;
  hintPt: string;
  hintEn: string;
  verbsPt: string[];
  verbsEn: string[];
}

export const VERB_LADDER_LEVELS: VerbLadderLevel[] = [
  {
    id: 'descrever',
    levelLabelPt: 'Degrau 1 — Descrever / Mapear',
    levelLabelEn: 'Step 1 — Describe / Map',
    hintPt: 'Bom para objetivos específicos iniciais: mostrar o que existe.',
    hintEn: 'Best for early specific objectives: show what exists.',
    verbsPt: ['Identificar', 'Caracterizar', 'Descrever', 'Mapear'],
    verbsEn: ['Identify', 'Characterize', 'Describe', 'Map'],
  },
  {
    id: 'analisar',
    levelLabelPt: 'Degrau 2 — Comparar / Explicar',
    levelLabelEn: 'Step 2 — Compare / Explain',
    hintPt: 'Bom para ligar causas, fatores ou grupos diferentes.',
    hintEn: 'Best for connecting causes, factors, or different groups.',
    verbsPt: ['Analisar', 'Comparar', 'Relacionar', 'Investigar'],
    verbsEn: ['Analyze', 'Compare', 'Relate', 'Investigate'],
  },
  {
    id: 'avaliar',
    levelLabelPt: 'Degrau 3 — Avaliar / Propor',
    levelLabelEn: 'Step 3 — Evaluate / Propose',
    hintPt: 'Bom para Objetivo Geral e recomendações finais.',
    hintEn: 'Best for main objectives and final recommendations.',
    verbsPt: ['Avaliar', 'Verificar', 'Testar', 'Propor'],
    verbsEn: ['Evaluate', 'Verify', 'Test', 'Propose'],
  },
];
