import type { AcademicPhaseId, KnowledgeAreaId, UiLocale } from '../types/editor';
import type { GlossaryTermId } from './mentorGuideData';

export interface PhaseWeakStrongItem {
  phaseId: AcademicPhaseId;
  areaId: Exclude<KnowledgeAreaId, 'geral'>;
  weakPt: string;
  weakEn: string;
  strongPt: string;
  strongEn: string;
  whyPt: string;
  whyEn: string;
  templatePt: string;
  templateEn: string;
}

export interface PhaseBeginnerTip {
  phaseId: AcademicPhaseId;
  titlePt: string;
  titleEn: string;
  bodyPt: string;
  bodyEn: string;
  glossaryTermId?: GlossaryTermId;
}

export type MiniGuideId = 'titulo-resumo' | 'fontes-antiplagio' | 'recolha-etica';

export interface MiniGuideChecklistItem {
  id: string;
  labelPt: string;
  labelEn: string;
  detailPt?: string;
  detailEn?: string;
}

export interface AntiPlagiarismItem {
  id: string;
  titlePt: string;
  titleEn: string;
  rulePt: string;
  ruleEn: string;
  badPt: string;
  badEn: string;
  goodPt: string;
  goodEn: string;
}

export interface DataCollectionGuideItem {
  id: string;
  titlePt: string;
  titleEn: string;
  whenToUsePt: string;
  whenToUseEn: string;
  stepsPt: string[];
  stepsEn: string[];
}

export const PHASE_WEAK_STRONG_EXAMPLES: PhaseWeakStrongItem[] = [
  // ── 1. INTRODUÇÃO ──────────────────────────────────────────────────────────
  {
    phaseId: 'introducao',
    areaId: 'saude',
    weakPt: 'A diabetes é uma doença muito grave que existe há muitos anos no mundo inteiro e merece atenção.',
    weakEn: 'Diabetes is a very serious disease that has existed worldwide for many years and deserves attention.',
    strongPt: 'Apesar das campanhas de rastreio, a adesão ao acompanhamento da diabetes tipo 2 em centros urbanos permanece limitada; contudo, faltam evidências locais sobre barreiras de comunicação clínica. Este estudo analisa essas barreiras para apoiar protocolos de triagem.',
    strongEn: 'Despite screening campaigns, follow-up adherence for type 2 diabetes in urban clinics remains limited; however, local evidence on clinical communication barriers is scarce. This study examines these barriers to inform triage protocols.',
    whyPt: 'Vai do contexto real à lacuna específica e termina com o objetivo claro (modelo CARS).',
    whyEn: 'Moves from concrete context to a specific gap and ends with a clear study objective (CARS model).',
    templatePt: 'Nos últimos anos, [fenómeno de saúde] tem ganho relevância em [contexto/população]. Contudo, ainda existe pouca evidência sobre [lacuna específica]. Assim, este estudo tem como objetivo [objetivo geral] em [local e período].',
    templateEn: 'In recent years, [health phenomenon] has gained relevance in [context/population]. However, limited evidence exists regarding [specific gap]. Therefore, this study aims to [general objective] in [setting and period].',
  },
  {
    phaseId: 'introducao',
    areaId: 'educacao',
    weakPt: 'A educação é a base da sociedade e hoje os alunos usam muito telemóvel na sala de aula.',
    weakEn: 'Education is the foundation of society and today students use phones a lot in the classroom.',
    strongPt: 'A adoção de recursos móveis no ensino secundário ampliou o acesso a conteúdos, mas ainda há pouca clareza sobre o seu efeito na autorregulação da leitura. Este trabalho investiga como estudantes utilizam esses recursos na preparação de avaliações.',
    strongEn: 'Mobile learning adoption in secondary schools expanded content access, yet its effect on reading self-regulation remains unclear. This study investigates how students use these tools when preparing for assessments.',
    whyPt: 'Evita lugares-comuns e delimita público, tema e lacuna pedagógica.',
    whyEn: 'Avoids clichés and narrows down audience, focus, and pedagogical gap.',
    templatePt: 'A utilização de [recurso/prática educativa] em [nível de ensino] apresenta potencial relevante, mas permanece pouco explorada no que toca a [lacuna]. Este estudo procura [objetivo geral] junto de [participantes/contexto].',
    templateEn: 'The use of [educational practice/tool] in [education level] holds strong potential, yet remains underexplored regarding [gap]. This study seeks to [general objective] among [participants/context].',
  },
  {
    phaseId: 'introducao',
    areaId: 'tecnologia',
    weakPt: 'A inteligência artificial está em todo o lado e é o futuro da computação.',
    weakEn: 'Artificial intelligence is everywhere and is the future of computing.',
    strongPt: 'Modelos de linguagem aceleraram a triagem documental em pequenas organizações; porém, soluções dependentes de nuvem elevam riscos de privacidade e latência. Este trabalho propõe e avalia uma arquitetura local de baixo custo.',
    strongEn: 'Language models have accelerated document triage in small organizations; however, cloud-dependent setups raise privacy and latency risks. This work proposes and evaluates a low-cost local architecture.',
    whyPt: 'Define um problema técnico verificável (privacidade/latência) em vez de entusiasmo genérico.',
    whyEn: 'Frames a verifiable technical problem (privacy/latency) rather than generic hype.',
    templatePt: 'Embora [tecnologia/abordagem] tenha melhorado [métrica/processo], persistem limitações relacionadas com [restrição técnica]. Neste contexto, este trabalho propõe [artefato/estudo] para [objetivo mensurável].',
    templateEn: 'Although [technology/approach] has improved [metric/process], limitations remain regarding [technical constraint]. In this context, this work proposes [artifact/study] to [measurable objective].',
  },
  {
    phaseId: 'introducao',
    areaId: 'gestao',
    weakPt: 'As pequenas empresas são importantes para a economia e precisam de boa gestão.',
    weakEn: 'Small businesses are important to the economy and need good management.',
    strongPt: 'Microempresas do comércio urbano enfrentam elevada rotatividade no primeiro ano; todavia, o papel do controlo básico de fluxo de caixa na sobrevivência desses negócios ainda é pouco documentado. Este estudo analisa essa relação.',
    strongEn: 'Urban retail microenterprises face high first-year turnover; however, the role of basic cash-flow tracking in survival remains underdocumented. This study examines this relationship.',
    whyPt: 'Liga um indicador económico concreto (sobrevivência no 1.º ano) a uma prática de gestão.',
    whyEn: 'Connects a concrete economic indicator (first-year survival) to a specific management practice.',
    templatePt: 'No setor de [setor económico], [desafio organizacional] afeta diretamente [indicador]. Apesar disso, poucos estudos examinam [fator específico]. Este trabalho analisa [objetivo geral] em [universo/período].',
    templateEn: 'Within the [economic sector], [organizational challenge] directly affects [indicator]. Nevertheless, few studies examine [specific factor]. This work analyzes [general objective] across [scope/period].',
  },
  {
    phaseId: 'introducao',
    areaId: 'direito-sociais',
    weakPt: 'Os direitos humanos devem ser respeitados por todos os cidadãos e governos.',
    weakEn: 'Human rights should be respected by all citizens and governments.',
    strongPt: 'Embora o quadro normativo garanta acesso à informação pública, persistem assimetrias na resposta administrativa em municípios periféricos. Esta investigação analisa os mecanismos de transparência efetivamente aplicados entre [ano] e [ano].',
    strongEn: 'Although the legal framework guarantees access to public information, asymmetries persist in administrative responsiveness across peripheral municipalities. This study analyzes transparency mechanisms actually enforced between [year] and [year].',
    whyPt: 'Contrasta a norma escrita com a aplicação prática num período e espaço delimitados.',
    whyEn: 'Contrasts written law with practical enforcement across a defined time and place.',
    templatePt: 'Apesar de [norma/política pública] prever [direito/diretriz], observam-se dificuldades em [aplicação prática]. O presente estudo analisa [objetivo geral] no contexto de [recorte espacial e temporal].',
    templateEn: 'Although [law/public policy] establishes [right/guideline], challenges persist in [practical implementation]. This study analyzes [general objective] within [spatial and temporal scope].',
  },

  // ── 2. REFERENCIAL TEÓRICO ────────────────────────────────────────────────
  {
    phaseId: 'referencial',
    areaId: 'saude',
    weakPt: 'Silva (2020) diz que a adesão é baixa. Costa (2021) diz que a comunicação importa. Mendes (2022) diz que os custos também influenciam.',
    weakEn: 'Silva (2020) says adherence is low. Costa (2021) says communication matters. Mendes (2022) says costs also matter.',
    strongPt: 'Enquanto Silva (2020) atribui a baixa adesão sobretudo a barreiras financeiras, Costa (2021) e Mendes (2022) destacam que a compreensão da prescrição medeia esse efeito — tensão ainda pouco testada em cuidados primários.',
    strongEn: 'While Silva (2020) attributes low adherence mainly to financial barriers, Costa (2021) and Mendes (2022) show that prescription comprehension mediates this effect — a tension rarely tested in primary care.',
    whyPt: 'Sintetiza e compara autores em torno de uma ideia, em vez de fazer uma lista desligada.',
    whyEn: 'Synthesizes and compares authors around a single claim instead of listing summaries.',
    templatePt: 'Por um lado, [Autor A (ano)] sustenta que [tese A]. Por outro, [Autor B (ano)] argumenta que [tese B/matiz]. Esta divergência evidencia a necessidade de examinar [lacuna no seu contexto].',
    templateEn: 'On one hand, [Author A (year)] argues that [claim A]. On the other, [Author B (year)] contends that [claim B/nuance]. This tension highlights the need to examine [gap in your context].',
  },
  {
    phaseId: 'referencial',
    areaId: 'educacao',
    weakPt: 'Neste capítulo vou copiar as definições de avaliação formativa encontradas em três livros.',
    weakEn: 'In this chapter I will copy the definitions of formative assessment found in three books.',
    strongPt: 'A avaliação formativa é aqui compreendida como ciclo contínuo de retroalimentação (Black & Wiliam, 1998), distinto da classificação somativa por orientar o ajuste imediato da estratégia de ensino.',
    strongEn: 'Formative assessment is framed here as a continuous feedback cycle (Black & Wiliam, 1998), distinct from summative grading because it guides immediate instructional adjustment.',
    whyPt: 'Define o conceito operacionalmente e explica como ele será usado na pesquisa.',
    whyEn: 'Defines the concept operationally and clarifies how it guides the study.',
    templatePt: 'Para efeitos deste estudo, entende-se [conceito central] como [definição sintética com suas palavras] ([Autor, ano]), distinguindo-se de [conceito próximo] por [critério-chave].',
    templateEn: 'For this study, [core concept] is understood as [concise paraphrase] ([Author, year]), distinguished from [related concept] by [key criterion].',
  },
  {
    phaseId: 'referencial',
    areaId: 'tecnologia',
    weakPt: 'Existem muitas ferramentas boas na internet e cada programador escolhe a que gosta mais.',
    weakEn: 'There are many good tools on the internet and each developer picks the one they like best.',
    strongPt: 'Estudos comparativos indicam que arquiteturas indexadas reduzem o tempo de consulta face a varreduras lineares; porém, aumentam a complexidade de manutenção em bases pequenas, justificando avaliar o compromisso entre latência e simplicidade.',
    strongEn: 'Comparative studies indicate that indexed architectures reduce query time over linear scans; however, they increase maintenance overhead in small datasets, warranting evaluation of latency versus simplicity.',
    whyPt: 'Relaciona escolhas técnicas a critérios comparativos (trade-offs) documentados.',
    whyEn: 'Grounds technical choices in documented comparative trade-offs.',
    templatePt: 'Comparações recentes mostram que [abordagem A] supera [abordagem B] em [critério 1], mas apresenta desvantagens em [critério 2] ([Autor, ano]). Essa relação orienta a escolha de [solução do estudo].',
    templateEn: 'Recent comparisons show that [approach A] outperforms [approach B] on [criterion 1], yet trails on [criterion 2] ([Author, year]). This trade-off guides the selection of [study solution].',
  },
  {
    phaseId: 'referencial',
    areaId: 'gestao',
    weakPt: 'Kotler e Drucker são autores muito famosos de gestão e falaram sobre clientes.',
    weakEn: 'Kotler and Drucker are very famous management authors who talked about customers.',
    strongPt: 'A literatura clássica enfatiza a orientação ao cliente como fonte de vantagem competitiva, mas pesquisas recentes em mercados informais apontam que a flexibilidade de crédito pesa igualmente na retenção.',
    strongEn: 'Classic literature stresses customer orientation as a source of competitive advantage, yet recent research in informal markets notes that credit flexibility weighs equally in retention.',
    whyPt: 'Liga teoria clássica a evidência empírica recente e ao contexto real do estudo.',
    whyEn: 'Bridges classic theory with recent empirical evidence in the study context.',
    templatePt: 'Embora a abordagem clássica destaque [princípio teórico] ([Autor, ano]), estudos recentes em [contexto semelhante] evidenciam o papel de [fator complementar] ([Autor, ano]).',
    templateEn: 'While classic theory emphasizes [theoretical principle] ([Author, year]), recent studies in [similar context] highlight the role of [complementary factor] ([Author, year]).',
  },
  {
    phaseId: 'referencial',
    areaId: 'direito-sociais',
    weakPt: 'Segundo a lei, todos são iguais e ninguém pode ser discriminado.',
    weakEn: 'According to the law, everyone is equal and nobody may be discriminated against.',
    strongPt: 'A doutrina distingue igualdade formal, prevista no texto constitucional, de igualdade material, que exige políticas afirmativas para mitigar desigualdades estruturais no acesso à justiça.',
    strongEn: 'Legal scholarship distinguishes formal equality, enshrined in constitutional text, from substantive equality, which requires targeted policies to address structural barriers to justice.',
    whyPt: 'Usa distinções conceptuais rigorosas para sustentar a análise crítica.',
    whyEn: 'Applies precise conceptual distinctions to support critical analysis.',
    templatePt: 'No debate doutrinário, distingue-se [conceito 1] de [conceito 2] ([Autor, ano]): enquanto o primeiro trata de [aspeto A], o segundo permite analisar [aspeto B] no caso estudado.',
    templateEn: 'In scholarly debate, [concept 1] is distinguished from [concept 2] ([Author, year]): while the former addresses [aspect A], the latter enables analyzing [aspect B] in this case.',
  },

  // ── 3. METODOLOGIA ────────────────────────────────────────────────────────
  {
    phaseId: 'metodologia',
    areaId: 'saude',
    weakPt: 'Vamos entrevistar algumas pessoas no hospital para ver o que elas acham.',
    weakEn: 'We will interview some people at the hospital to see what they think.',
    strongPt: 'Realizou-se estudo qualitativo exploratório com entrevistas semiestruturadas junto de [N] utentes adultos selecionados por conveniência até saturação temática, após consentimento informado escrito e aprovação ética.',
    strongEn: 'An exploratory qualitative study used semi-structured interviews with [N] adult patients recruited by convenience until thematic saturation, following written informed consent and ethics approval.',
    whyPt: 'Indica desenho, instrumento, critério amostral, saturação e conformidade ética.',
    whyEn: 'Specifies design, instrument, sampling criteria, saturation, and ethics compliance.',
    templatePt: 'Trata-se de um estudo de abordagem [qualitativa/quantitativa/mista], com [técnica de recolha], aplicado a [N participantes/registos] selecionados por [critério]. Os dados serão analisados por [técnica], respeitando [procedimento ético].',
    templateEn: 'This is a [qualitative/quantitative/mixed] study using [collection technique] with [N participants/records] selected via [criteria]. Data will be analyzed through [technique], following [ethical safeguard].',
  },
  {
    phaseId: 'metodologia',
    areaId: 'educacao',
    weakPt: 'Fiz um questionário no Google Forms e mandei para os colegas responderem.',
    weakEn: 'I made a Google Forms survey and sent it to classmates to answer.',
    strongPt: 'Aplicou-se um questionário estruturado em escala Likert (pré-testado com [N] estudantes) a [N] alunos de [turmas], garantindo anonimato e participação voluntária; as respostas foram analisadas por estatística descritiva.',
    strongEn: 'A structured Likert-scale questionnaire (piloted with [N] students) was administered to [N] learners across [classes], ensuring anonymity and voluntary participation; responses underwent descriptive analysis.',
    whyPt: 'Explica pré-teste, estrutura do instrumento, proteção dos participantes e análise.',
    whyEn: 'Documents piloting, instrument format, participant safeguards, and analysis method.',
    templatePt: 'Utilizou-se [instrumento], previamente testado junto de [N] sujeitos para validar clareza. A recolha decorreu entre [mês/ano] e [mês/ano], de forma anónima, seguindo-se [método de análise].',
    templateEn: 'A [instrument] was used and piloted with [N] respondents to confirm clarity. Collection ran from [month/year] to [month/year] anonymously, followed by [analysis method].',
  },
  {
    phaseId: 'metodologia',
    areaId: 'tecnologia',
    weakPt: 'Desenvolvi o sistema usando código moderno e testei para ver se funcionava.',
    weakEn: 'I developed the system using modern code and tested it to see if it worked.',
    strongPt: 'Seguiu-se a abordagem Design Science Research: construção do protótipo, validação com [N] cenários padronizados e medição de tempo médio de resposta e taxa de acerto em hardware [especificação].',
    strongEn: 'A Design Science Research workflow was applied: prototype build, validation across [N] standardized scenarios, and measurement of mean response latency and accuracy on [spec] hardware.',
    whyPt: 'Torna a avaliação reprodutível ao explicitar protocolo, métricas e ambiente de teste.',
    whyEn: 'Makes evaluation reproducible by naming protocol, metrics, and test environment.',
    templatePt: 'O desenvolvimento seguiu [método/ciclo], culminando na avaliação de [artefato] através de [N cenários/testes] com as métricas [métrica 1 e métrica 2], executados em [ambiente controlado].',
    templateEn: 'Development followed [method/cycle], culminating in evaluating [artifact] across [N scenarios/tests] using [metric 1 and metric 2] within [controlled environment].',
  },
  {
    phaseId: 'metodologia',
    areaId: 'gestao',
    weakPt: 'Estudei uma empresa e conversei com o gerente.',
    weakEn: 'I studied a company and talked with the manager.',
    strongPt: 'Adotou-se um estudo de caso único incorporando triangulação de fontes: análise de relatórios trimestrais ([período]), observação direta e [N] entrevistas semiestruturadas com gestores operacionais.',
    strongEn: 'A single-case study was adopted using source triangulation: analysis of quarterly reports ([period]), direct observation, and [N] semi-structured interviews with operations managers.',
    whyPt: 'Justifica a credibilidade pela triangulação de documentos, observação e entrevistas.',
    whyEn: 'Establishes credibility by triangulating records, observation, and interviews.',
    templatePt: 'Optou-se por um estudo de caso em [tipo de organização], combinando [fonte documental], [instrumento 2] e [N entrevistas] para triangular perspetivas. A análise recorreu a [técnica].',
    templateEn: 'A case study was conducted at [organization type], combining [document source], [instrument 2], and [N interviews] to triangulate perspectives. Analysis relied on [technique].',
  },
  {
    phaseId: 'metodologia',
    areaId: 'direito-sociais',
    weakPt: 'Pesquisei várias leis e artigos que encontrei na internet.',
    weakEn: 'I searched several laws and articles I found online.',
    strongPt: 'Efetuou-se análise documental de [N] diplomas legais e decisões judiciais publicados entre [ano] e [ano] em bases oficiais, categorizados segundo critérios de acessibilidade, prazo e fundamentação.',
    strongEn: 'Documentary analysis examined [N] statutes and court rulings published between [year] and [year] in official repositories, coded by accessibility, turnaround time, and legal reasoning.',
    whyPt: 'Define corpus, recorte temporal, fonte oficial e categorias de análise.',
    whyEn: 'Specifies corpus, date window, official sources, and analytical coding criteria.',
    templatePt: 'A recolha baseou-se em pesquisa documental junto de [bases oficiais], reunindo [N documentos] publicados entre [ano] e [ano]. O corpus foi categorizado segundo [critérios analíticos].',
    templateEn: 'Data gathering relied on documentary research in [official databases], assembling [N records] issued between [year] and [year]. The corpus was coded by [analytical criteria].',
  },

  // ── 4. RESULTADOS ─────────────────────────────────────────────────────────
  {
    phaseId: 'resultados',
    areaId: 'saude',
    weakPt: 'A maioria dos doentes gostou do serviço e parece que o programa funciona muito bem.',
    weakEn: 'Most patients liked the service and it seems the program works very well.',
    strongPt: 'Dos [N] participantes avaliados, [X]% ([n]) relataram compreender o esquema posológico após o folheto ilustrado, em contraste com [Y]% ([n]) no grupo sem apoio visual (ver Tabela [k]).',
    strongEn: 'Of the [N] evaluated participants, [X]% ([n]) reported understanding the dosing schedule after receiving the illustrated leaflet, compared with [Y]% ([n]) without visual aids (see Table [k]).',
    whyPt: 'Apresenta números exatos sem adjetivos subjetivos e remete para a tabela correspondente.',
    whyEn: 'Reports exact figures without subjective adjectives and points directly to the table.',
    templatePt: 'Entre os [N] casos analisados, observou-se que [resultado objetivo/valor] em [grupo/categoria], face a [valor comparativo] em [outro grupo], conforme sintetizado na [Tabela/Figura k].',
    templateEn: 'Among the [N] analyzed cases, [objective finding/value] was observed in [group/category], versus [comparative value] in [other group], as summarized in [Table/Figure k].',
  },
  {
    phaseId: 'resultados',
    areaId: 'educacao',
    weakPt: 'Os alunos tiraram notas melhores e ficaram mais motivados como eu já esperava.',
    weakEn: 'Students got better grades and felt more motivated just as I expected.',
    strongPt: 'Nas avaliações diagnóstica e final, a mediana subiu de [X] para [Y] pontos; os excertos qualitativos destacaram o feedback por rubrica em [n] de [N] depoimentos.',
    strongEn: 'Between diagnostic and final assessments, the median rose from [X] to [Y] points; qualitative excerpts highlighted rubric feedback in [n] of [N] reflections.',
    whyPt: 'Separa claramente o dado observado de interpretações ou expectativas pessoais.',
    whyEn: 'Cleanly separates observed evidence from personal expectations or opinions.',
    templatePt: 'Os dados revelaram [variação/padrão observado], passando de [valor inicial] para [valor final]. Na vertente qualitativa, [n] de [N] participantes mencionaram [categoria emergente].',
    templateEn: 'Data showed [observed shift/pattern], moving from [baseline] to [final value]. Qualitatively, [n] of [N] participants cited [emergent theme].',
  },
  {
    phaseId: 'resultados',
    areaId: 'tecnologia',
    weakPt: 'O protótipo ficou super rápido e não deu erros nos meus testes.',
    weakEn: 'The prototype became super fast and had no errors in my tests.',
    strongPt: 'Nos [N] ensaios executados, a latência mediana foi de [X] ms (mín.: [a]; máx.: [b]), com [Y]% de classificação correta e [k] casos de falha documentados na secção de exceções.',
    strongEn: 'Across [N] test runs, median latency was [X] ms (min: [a]; max: [b]), with [Y]% accuracy and [k] failure cases documented in the exception log.',
    whyPt: 'Reporta dispersão, acurácia e falhas reais — essencial para rigor científico.',
    whyEn: 'Reports spread, accuracy, and actual failure cases — essential for rigor.',
    templatePt: 'Durante os [N] testes executados, o protótipo atingiu [métrica principal] de [valor] (variação: [mín.–máx.]). Foram registadas [k] ocorrências de limitação em [cenário específico].',
    templateEn: 'Across [N] test runs, the prototype achieved [primary metric] of [value] (range: [min–max]). [k] limitation cases were recorded under [specific scenario].',
  },
  {
    phaseId: 'resultados',
    areaId: 'gestao',
    weakPt: 'Os números da empresa mostram que ela vendeu bem e teve problemas de gestão.',
    weakEn: 'The company numbers show it sold well and had management problems.',
    strongPt: 'No período [ano–ano], a receita cresceu [X]%, porém o prazo médio de recebimento ampliou-se de [a] para [b] dias, elevando a necessidade de capital de giro (Figura [k]).',
    strongEn: 'During [year–year], revenue grew [X]%, yet average collection period rose from [a] to [b] days, increasing working capital requirements (Figure [k]).',
    whyPt: 'Evidencia tanto o desempenho positivo como a tensão financeira com métricas objetivas.',
    whyEn: 'Shows both positive performance and financial tension using objective metrics.',
    templatePt: 'No período [início–fim], [indicador 1] registou [valor/variação], enquanto [indicador 2] passou de [a] para [b], conforme ilustrado na [Figura/Tabela k].',
    templateEn: 'Over [start–end], [indicator 1] recorded [value/change], whereas [indicator 2] moved from [a] to [b], as illustrated in [Figure/Table k].',
  },
  {
    phaseId: 'resultados',
    areaId: 'direito-sociais',
    weakPt: 'A maioria dos processos analisados demorou muito e violou os princípios legais.',
    weakEn: 'Most analyzed cases took too long and violated legal principles.',
    strongPt: 'Das [N] solicitações analisadas, [n] ([X]%) obtiveram resposta dentro do prazo legal, [m] ([Y]%) excederam [d] dias e [k] não continham fundamentação explícita.',
    strongEn: 'Of the [N] requests examined, [n] ([X]%) received a response within the statutory deadline, [m] ([Y]%) exceeded [d] days, and [k] lacked explicit legal reasoning.',
    whyPt: 'Quantifica ocorrências por categoria sem antecipar juízos conclusivos.',
    whyEn: 'Quantifies findings by category without jumping ahead to legal conclusions.',
    templatePt: 'Do total de [N] documentos analisados, [n] ([X]%) cumpriram [critério 1], enquanto [m] ([Y]%) apresentaram [lacuna/padrão 2] (ver Quadro [k]).',
    templateEn: 'Of the [N] records reviewed, [n] ([X]%) met [criterion 1], while [m] ([Y]%) exhibited [gap/pattern 2] (see Chart [k]).',
  },

  // ── 5. DISCUSSÃO ──────────────────────────────────────────────────────────
  {
    phaseId: 'discussao',
    areaId: 'saude',
    weakPt: 'Como vimos nos resultados, [X]% dos pacientes aderiram. Isso prova que o folheto cura a baixa adesão.',
    weakEn: 'As seen in results, [X]% adhered. This proves the leaflet cures low adherence.',
    strongPt: 'A maior compreensão observada com apoio visual converge com [Autor, ano], embora o tamanho amostral reduzido impeça inferência causal. Fatores socioeconómicos não medidos podem ter influenciado a adesão.',
    strongEn: 'Higher comprehension with visual aids aligns with [Author, year], though the modest sample precludes causal inference. Unmeasured socioeconomic factors may also have influenced adherence.',
    whyPt: 'Dialoga com a literatura e aplica cautela epistémica em vez de exagerar causalidade.',
    whyEn: 'Engages prior literature and applies epistemic hedging rather than overclaiming.',
    templatePt: 'O achado [síntese do resultado] converge com [Autor, ano] (ou diverge de [Autor, ano]). Contudo, deve interpretar-se com cautela devido a [limitação metodológica], sugerindo que [explicação alternativa possível].',
    templateEn: 'The finding [result summary] aligns with [Author, year] (or diverges from [Author, year]). However, it should be interpreted cautiously due to [methodological limitation], suggesting [possible alternative explanation].',
  },
  {
    phaseId: 'discussao',
    areaId: 'educacao',
    weakPt: 'Os professores deveriam mudar tudo e usar apenas esta técnica.',
    weakEn: 'Teachers should change everything and only use this technique.',
    strongPt: 'O progresso associado às rubricas dialoga com a literatura de avaliação formativa ([Autor, ano]); entretanto, a carga docente e o tamanho das turmas limitam a generalização direta para outros níveis.',
    strongEn: 'Progress linked to rubrics echoes formative assessment literature ([Author, year]); however, teacher workload and class sizes limit direct generalization to other grade levels.',
    whyPt: 'Compara teoria e prática reconhecendo condicionantes reais do ambiente escolar.',
    whyEn: 'Links theory and evidence while acknowledging real classroom constraints.',
    templatePt: 'Estes resultados reforçam [conceito/Autor (ano)] ao indicar [implicação]. Todavia, fatores contextuais como [restrição] explicam por que o efeito pode variar em [outro cenário].',
    templateEn: 'These findings reinforce [concept/Author (year)] by pointing to [implication]. Yet contextual factors such as [constraint] may explain why effects vary in [other setting].',
  },
  {
    phaseId: 'discussao',
    areaId: 'tecnologia',
    weakPt: 'O nosso sistema é melhor do que todos os outros existentes no mercado.',
    weakEn: 'Our system is better than every other one on the market.',
    strongPt: 'O ganho de privacidade pela execução local confirma a viabilidade arquitetural face a modelos em nuvem ([Autor, ano]), mas o tempo de processamento em máquinas modestas impõe compromisso face à escala.',
    strongEn: 'Privacy gains from local execution confirm architectural feasibility compared with cloud setups ([Author, year]), though processing time on modest hardware imposes a scalability trade-off.',
    whyPt: 'Avalia forças e custos arquiteturais com sobriedade e referência a estudos prévios.',
    whyEn: 'Evaluates architectural strengths and costs objectively against prior work.',
    templatePt: 'Face a [referência/baseline], a solução proposta apresenta vantagem em [critério 1], porém mantém limitação em [critério 2], sobretudo quando [condição de escala].',
    templateEn: 'Compared with [baseline/prior work], the proposed solution offers gains in [criterion 1], yet retains constraints in [criterion 2], particularly under [scale condition].',
  },
  {
    phaseId: 'discussao',
    areaId: 'gestao',
    weakPt: 'A empresa só precisa de vender mais e contratar um novo diretor financeiro.',
    weakEn: 'The company just needs to sell more and hire a new finance director.',
    strongPt: 'A dissociação entre crescimento de vendas e liquidez reflete o fenómeno descrito por [Autor, ano]: a expansão acelerada sem política de crédito estruturada pode agravar a exposição ao risco de tesouraria.',
    strongEn: 'The gap between sales growth and liquidity mirrors [Author, year]: rapid expansion without structured credit policy can worsen treasury exposure.',
    whyPt: 'Interpreta o padrão empírico com base num mecanismo conceptual reconhecido.',
    whyEn: 'Interprets the empirical pattern through an established conceptual mechanism.',
    templatePt: 'A tensão observada entre [variável A] e [variável B] pode ser explicada por [mecanismo/Autor (ano)], sugerindo que [implicação prática cautelosa] merece atenção em [tipo de organização].',
    templateEn: 'The observed tension between [variable A] and [variable B] may be explained by [mechanism/Author (year)], suggesting that [cautious implication] merits attention in [organization type].',
  },
  {
    phaseId: 'discussao',
    areaId: 'direito-sociais',
    weakPt: 'O Estado falhou completamente e não respeita a lei.',
    weakEn: 'The State completely failed and does not respect the law.',
    strongPt: 'A disparidade de prazos e fundamentação corrobora estudos sobre capacidade institucional ([Autor, ano]), indicando que a eficácia normativa depende não apenas do texto legal, mas de recursos e formação administrativa.',
    strongEn: 'Disparities in response times and reasoning corroborate institutional capacity studies ([Author, year]), indicating that legal effectiveness relies not only on statutory text but also on resources and training.',
    whyPt: 'Substitui crítica genérica por interpretação estruturada e baseada em evidência.',
    whyEn: 'Replaces sweeping blame with structured, evidence-backed interpretation.',
    templatePt: 'A discrepância verificada entre [norma prevista] e [prática observada] converge com [Autor, ano], sugerindo que fatores como [condição institucional] mediam a efetividade do direito analisado.',
    templateEn: 'The gap between [statutory rule] and [observed practice] aligns with [Author, year], suggesting that factors such as [institutional condition] mediate legal effectiveness.',
  },

  // ── 6. CONCLUSÃO ──────────────────────────────────────────────────────────
  {
    phaseId: 'conclusao',
    areaId: 'saude',
    weakPt: 'Em conclusão, aprendemos muito sobre saúde neste trabalho e ainda há muita coisa nova para descobrir.',
    weakEn: 'In conclusion, we learned a lot about health in this work and there is still much to discover.',
    strongPt: 'Respondendo à pergunta de partida, as barreiras de comunicação mostraram-se associadas à compreensão da prescrição no grupo estudado. Como limitação, destaca-se a amostra restrita; pesquisas futuras devem testar a intervenção em múltiplas unidades.',
    strongEn: 'Addressing the research question, communication barriers were associated with prescription comprehension in the studied cohort. As a limitation, the sample was restricted; future studies should test the intervention across multiple clinics.',
    whyPt: 'Retoma a pergunta, sintetiza o contributo, assume limitações e aponta próximo passo concreto.',
    whyEn: 'Answers the research question, states the contribution, notes limits, and proposes concrete next steps.',
    templatePt: 'Retomando a pergunta de partida ([síntese]), este estudo cumpriu o objetivo de [objetivo] ao evidenciar [principal contributo]. Entre as limitações, reconhece-se [limitação]. Recomenda-se que estudos futuros investiguem [próximo passo].',
    templateEn: 'Returning to the research question ([summary]), this study met its objective of [objective] by showing [key contribution]. Limitations include [limitation]. Future studies should investigate [next step].',
  },
  {
    phaseId: 'conclusao',
    areaId: 'educacao',
    weakPt: 'Por fim, esperamos que as escolas melhorem com estas ideias.',
    weakEn: 'Finally, we hope schools improve with these ideas.',
    strongPt: 'Os objetivos específicos foram cumpridos ao mapear estratégias de estudo e testar o efeito das rubricas. Embora o desenho não permita generalização nacional, os resultados oferecem critérios replicáveis para avaliação contínua.',
    strongEn: 'Specific objectives were met by mapping study habits and examining rubric feedback. While the design does not generalize nationally, results offer replicable criteria for continuous assessment.',
    whyPt: 'Fecha o ciclo com os objetivos sem adicionar dados novos nem promessas exageradas.',
    whyEn: 'Closes the loop on objectives without introducing new data or overclaiming.',
    templatePt: 'Conclui-se que [resposta direta ao objetivo], confirmando/parcialmente [hipótese ou pressuposto]. Apesar de [limitação do contexto], o estudo contribui com [contributo prático/teórico] e sugere [investigação futura].',
    templateEn: 'It is concluded that [direct answer to objective], supporting/qualifying [assumption or hypothesis]. Despite [contextual limit], the study contributes [practical/theoretical output] and suggests [future work].',
  },
  {
    phaseId: 'conclusao',
    areaId: 'tecnologia',
    weakPt: 'Concluímos que programar é difícil, mas o nosso software ficou bom.',
    weakEn: 'We conclude that programming is hard, but our software turned out good.',
    strongPt: 'O protótipo validou a viabilidade da triagem local nos [N] cenários avaliados, cumprindo o objetivo de privacidade com latência aceitável. A principal limitação foi o tamanho reduzido do corpus; recomenda-se benchmark com bases públicas maiores.',
    strongEn: 'The prototype validated local triage feasibility across [N] test scenarios, meeting the privacy objective with acceptable latency. The main limitation was the small corpus; larger public benchmarks are recommended.',
    whyPt: 'Relaciona o resultado final diretamente às metas do projeto e ao que falta testar.',
    whyEn: 'Maps final outcomes directly to project goals and clearly states remaining tests.',
    templatePt: 'O artefato proposto respondeu ao problema de [problema técnico] nos cenários avaliados, alcançando [resultado-chave]. Como limitação, aponta-se [restrição]. Trabalhos futuros deverão explorar [evolução].',
    templateEn: 'The proposed artifact addressed [technical problem] across tested scenarios, achieving [key outcome]. Key limitations include [constraint]. Future work should explore [extension].',
  },
  {
    phaseId: 'conclusao',
    areaId: 'gestao',
    weakPt: 'Em síntese, todas as empresas devem seguir as nossas recomendações para ter lucro.',
    weakEn: 'In summary, every company must follow our recommendations to profit.',
    strongPt: 'O estudo atingiu o objetivo de identificar estrangulamentos de liquidez no caso analisado, evidenciando o papel do acompanhamento semanal de recebimentos. Por tratar-se de estudo único, recomenda-se comparação multissetorial.',
    strongEn: 'The study met its goal of identifying liquidity bottlenecks in the examined case, highlighting weekly receivables tracking. As a single-case study, multisector comparison is recommended.',
    whyPt: 'Entrega síntese fiel ao escopo e evita recomendações universais sem suporte.',
    whyEn: 'Delivers a scope-faithful synthesis and avoids unsupported universal prescriptions.',
    templatePt: 'Atendendo ao objetivo geral de [objetivo], verificou-se que [síntese principal]. A principal restrição decorre de [escopo/amostra]. Sugere-se ampliar a análise a [novo setor/período].',
    templateEn: 'Addressing the general objective of [objective], findings indicate [core synthesis]. The main constraint stems from [scope/sample]. Expanding analysis to [new sector/period] is suggested.',
  },
  {
    phaseId: 'conclusao',
    areaId: 'direito-sociais',
    weakPt: 'Termino este trabalho dizendo que a justiça tem de melhorar urgentemente.',
    weakEn: 'I end this paper saying that justice must urgently improve.',
    strongPt: 'Os achados respondem à questão inicial ao demonstrar lacunas de fundamentação nos registos examinados. Sem pretender esgotar o tema, o estudo fornece indicadores úteis para auditorias administrativas e futuras análises comparativas.',
    strongEn: 'Findings answer the research question by documenting reasoning gaps in the reviewed records. Without claiming exhaustiveness, the study offers indicators for administrative audits and comparative follow-up.',
    whyPt: 'Mantém tom académico sereno, fecha a pergunta e propõe utilidade concreta.',
    whyEn: 'Maintains measured academic tone, answers the question, and notes practical utility.',
    templatePt: 'Retomando o problema inicialmente colocado, conclui-se que [síntese objetiva]. Reconhece-se como limitação [limitação documental/temporal], abrindo caminho a [nova investigação recomendada].',
    templateEn: 'Returning to the initial problem, it is concluded that [objective synthesis]. [Documentary/temporal limit] is acknowledged, opening avenues for [recommended future inquiry].',
  },
];

export const PHASE_BEGINNER_TIPS: Record<AcademicPhaseId, PhaseBeginnerTip> = {
  introducao: {
    phaseId: 'introducao',
    titlePt: 'Dica rápida — Introdução',
    titleEn: 'Quick tip — Introduction',
    bodyPt: 'Escreva em 3 passos (modelo CARS): contextualize o tema, mostre o que ainda falta saber e feche dizendo o objetivo deste trabalho.',
    bodyEn: 'Write in 3 steps (CARS model): establish context, highlight what is still missing, and close with this study’s objective.',
    glossaryTermId: 'cars',
  },
  referencial: {
    phaseId: 'referencial',
    titlePt: 'Dica rápida — Referencial',
    titleEn: 'Quick tip — Literature Review',
    bodyPt: 'Evite colar citações soltas: agrupe 2 ou 3 autores por ideia, escreva com as suas palavras (paráfrase) e indique o que ainda precisa de resposta.',
    bodyEn: 'Avoid isolated quote dumps: group 2–3 authors by idea, paraphrase in your own words, and point out what remains unanswered.',
    glossaryTermId: 'parafrase',
  },
  metodologia: {
    phaseId: 'metodologia',
    titlePt: 'Dica rápida — Metodologia',
    titleEn: 'Quick tip — Methodology',
    bodyPt: 'Descreva o caminho de modo que outro colega consiga repetir: tipo de estudo, quem participou (amostra), instrumento, análise e ética.',
    bodyEn: 'Describe your steps so another reader could replicate them: design, participants (sample), instrument, analysis, and ethics.',
    glossaryTermId: 'amostra',
  },
  resultados: {
    phaseId: 'resultados',
    titlePt: 'Dica rápida — Resultados',
    titleEn: 'Quick tip — Results',
    bodyPt: 'Mostre primeiro o que os dados revelam de forma neutra (números, categorias, tabelas). Guarde explicações e comparações para a Discussão.',
    bodyEn: 'Present what the data shows neutrally first (numbers, themes, tables). Save explanations and comparisons for the Discussion.',
  },
  discussao: {
    phaseId: 'discussao',
    titlePt: 'Dica rápida — Discussão',
    titleEn: 'Quick tip — Discussion',
    bodyPt: 'Converse com os autores do Referencial e use cautela epistémica (“os dados sugerem”, “tende a”) em vez de afirmar certezas absolutas.',
    bodyEn: 'Connect back to your literature review and use epistemic hedging (“data suggests”, “tends to”) rather than absolute claims.',
    glossaryTermId: 'cautela-epistemica',
  },
  conclusao: {
    phaseId: 'conclusao',
    titlePt: 'Dica rápida — Conclusão',
    titleEn: 'Quick tip — Conclusion',
    bodyPt: 'Responda diretamente à pergunta de partida, reconheça as limitações reais e indique um próximo passo — sem introduzir dados novos.',
    bodyEn: 'Answer your research question directly, note real limitations, and suggest a concrete next step — without adding new data.',
    glossaryTermId: 'amarracao',
  },
};

export const MINI_GUIDE_CHECKLISTS: Record<MiniGuideId, MiniGuideChecklistItem[]> = {
  'titulo-resumo': [
    {
      id: 'mg_tr_title_concise',
      labelPt: 'Título claro, afirmativo (sem interrogação) e com 5–15 palavras',
      labelEn: 'Clear, declarative title (no question mark) in 5–15 words',
    },
    {
      id: 'mg_tr_resumo_moves',
      labelPt: 'Resumo inclui Contexto, Objetivo, Método, Resultados/Expectativa e Conclusão',
      labelEn: 'Abstract covers Context, Objective, Method, Results/Expected Outcome, and Conclusion',
    },
    {
      id: 'mg_tr_word_limit',
      labelPt: 'Resumo respeita o limite de palavras do perfil/norma',
      labelEn: 'Abstract stays within the active profile word limit',
    },
    {
      id: 'mg_tr_keywords',
      labelPt: '3 a 5 palavras-chave representativas (evitar repetir palavras vazias)',
      labelEn: '3 to 5 representative keywords (avoid generic filler words)',
    },
    {
      id: 'mg_tr_abstract_en',
      labelPt: 'Abstract traduzido com rigor (revisão de termos técnicos)',
      labelEn: 'Abstract accurately translated (technical terms checked)',
    },
  ],
  'fontes-antiplagio': [
    {
      id: 'mg_fa_databases',
      labelPt: 'Pesquisou em bases confiáveis (Google Académico, SciELO, PubMed, repositórios)',
      labelEn: 'Searched trusted databases (Google Scholar, SciELO, PubMed, repositories)',
    },
    {
      id: 'mg_fa_boolean',
      labelPt: 'Testou pelo menos uma string booleana (AND / OR) com sinónimos',
      labelEn: 'Tested at least one boolean search string (AND / OR) with synonyms',
    },
    {
      id: 'mg_fa_read_full',
      labelPt: 'Leu o texto completo antes de citar (não apenas o resumo)',
      labelEn: 'Read the full source before citing (not only the abstract)',
    },
    {
      id: 'mg_fa_paraphrase',
      labelPt: 'Reescreveu com as próprias palavras e manteve a fonte (autor, ano)',
      labelEn: 'Paraphrased in your own words and credited the source (author, year)',
    },
    {
      id: 'mg_fa_direct_quotes',
      labelPt: 'Citações diretas têm aspas/recuo e número de página exato',
      labelEn: 'Direct quotes include quotation marks/block indent and exact page number',
    },
    {
      id: 'mg_fa_match_refs',
      labelPt: 'Cada fonte citada no texto consta nas Referências finais',
      labelEn: 'Every in-text citation appears in the final References list',
    },
  ],
  'recolha-etica': [
    {
      id: 'mg_re_pilot',
      labelPt: 'Pré-testou o questionário ou guião de entrevista antes da aplicação real',
      labelEn: 'Piloted the survey or interview guide before full collection',
    },
    {
      id: 'mg_re_sampling',
      labelPt: 'Justificou o tamanho da amostra ou critério de saturação temática',
      labelEn: 'Justified sample size or thematic saturation criterion',
    },
    {
      id: 'mg_re_consent',
      labelPt: 'Preparou Termo de Consentimento Livre e Esclarecido (participação voluntária)',
      labelEn: 'Prepared Informed Consent form (voluntary participation)',
    },
    {
      id: 'mg_re_anonymize',
      labelPt: 'Definiu como anonimizar nomes, códigos e dados sensíveis',
      labelEn: 'Planned how to anonymize names, identifiers, and sensitive data',
    },
    {
      id: 'mg_re_storage',
      labelPt: 'Organizou cópia de segurança e pasta segura para o corpus recolhido',
      labelEn: 'Set up secure storage and backup for collected raw data/corpus',
    },
  ],
};

export const ANTI_PLAGIARISM_COMPARISON: AntiPlagiarismItem[] = [
  {
    id: 'short-quote',
    titlePt: 'Citação direta curta (até 3 linhas)',
    titleEn: 'Short direct quote (up to 3 lines)',
    rulePt: 'Copie fielmente entre aspas duplas no corpo do texto e inclua Autor, ano e página.',
    ruleEn: 'Copy verbatim inside double quotes inline and include Author, year, and page.',
    badPt: 'A escrita académica é um processo de descoberta que clarifica o pensamento do investigador.',
    badEn: 'Academic writing is a process of discovery that clarifies the researcher’s thinking.',
    goodPt: 'Segundo [Autor (ano, p. X)], “a escrita académica é um processo de descoberta que clarifica o pensamento”.',
    goodEn: 'According to [Author (year, p. X)], “academic writing is a process of discovery that clarifies thinking”.',
  },
  {
    id: 'long-quote',
    titlePt: 'Citação direta longa (mais de 3 linhas)',
    titleEn: 'Long block quote (over 3 lines)',
    rulePt: 'Use parágrafo próprio recuado (sem aspas), fonte menor conforme a norma e referência com página.',
    ruleEn: 'Use a separate indented block (no quotes), smaller font per style rules, plus page citation.',
    badPt: 'Colar 6 linhas de um artigo no meio do seu parágrafo sem aspas nem recuo.',
    badEn: 'Pasting 6 lines from a paper inline without quotation marks or block indentation.',
    goodPt: 'Bloco recuado (ex.: 4 cm na ABNT; 1,27 cm na APA), espaçamento simples e indicação (Autor, ano, p. X) ao final.',
    goodEn: 'Indented block (e.g., 4 cm ABNT / 0.5 in APA), single spacing, with (Author, year, p. X) at the end.',
  },
  {
    id: 'paraphrase',
    titlePt: 'Paráfrase correta vs. plágio por sinónimos',
    titleEn: 'True paraphrase vs. synonym swapping',
    rulePt: 'Trocar apenas 2 ou 3 palavras por sinónimos continua a ser plágio. Feche o texto e reescreva a ideia com a sua estrutura.',
    ruleEn: 'Swapping just 2–3 words with synonyms is still plagiarism. Close the source and rebuild the idea in your own structure.',
    badPt: '“A redação científica constitui um método de revelação que ilumina a reflexão do pesquisador.” (só trocou sinónimos)',
    badEn: '“Scientific composition constitutes a method of revelation that illuminates the scholar’s reflection.” (patchwriting)',
    goodPt: 'Escrever ajuda o autor a testar e refinar os próprios argumentos ao longo da pesquisa (Autor, ano).',
    goodEn: 'Writing helps researchers test and sharpen their own arguments throughout the study (Author, year).',
  },
];

export const DATA_COLLECTION_METHODS_GUIDE: DataCollectionGuideItem[] = [
  {
    id: 'questionario',
    titlePt: 'Questionário',
    titleEn: 'Survey / Questionnaire',
    whenToUsePt: 'Quando quer medir frequências, opiniões ou padrões num grupo maior de forma comparável.',
    whenToUseEn: 'Best for measuring frequencies, opinions, or comparable patterns across larger groups.',
    stepsPt: [
      'Ligue cada pergunta a um objetivo específico (evite perguntas sem uso).',
      'Use linguagem neutra e opções balanceadas (ex.: escala Likert 1–5).',
      'Faça um pré-teste com 3–5 pessoas antes de enviar ao grupo final.',
    ],
    stepsEn: [
      'Tie every question to a specific objective (cut unused items).',
      'Use neutral phrasing and balanced options (e.g., 1–5 Likert scale).',
      'Pilot with 3–5 respondents before full distribution.',
    ],
  },
  {
    id: 'entrevista',
    titlePt: 'Entrevista',
    titleEn: 'Interview',
    whenToUsePt: 'Quando precisa de profundidade, experiências pessoais e explicações de “como” e “porquê”.',
    whenToUseEn: 'Best for depth, lived experiences, and exploring “how” and “why”.',
    stepsPt: [
      'Prepare 6–10 perguntas abertas em guião semiestruturado.',
      'Peça autorização explícita antes de gravar áudio ou tomar notas.',
      'Transcreva e codifique temas recorrentes até atingir saturação.',
    ],
    stepsEn: [
      'Prepare 6–10 open-ended prompts in a semi-structured guide.',
      'Request explicit permission before recording audio or notes.',
      'Transcribe and code recurring themes until saturation.',
    ],
  },
  {
    id: 'documental',
    titlePt: 'Análise Documental',
    titleEn: 'Documentary Analysis',
    whenToUsePt: 'Quando o corpus é composto por leis, relatórios, atas, artigos ou registos públicos.',
    whenToUseEn: 'Best when your corpus comprises laws, reports, minutes, papers, or public records.',
    stepsPt: [
      'Defina critérios claros de inclusão/exclusão e o período analisado.',
      'Registe a origem oficial e data de acesso de cada documento.',
      'Crie uma grelha/tabela única de extração para manter consistência.',
    ],
    stepsEn: [
      'Set explicit inclusion/exclusion criteria and date boundaries.',
      'Log official source and access date for every record.',
      'Use one consistent extraction grid/table across the corpus.',
    ],
  },
  {
    id: 'etica',
    titlePt: 'Ética & Consentimento',
    titleEn: 'Ethics & Consent',
    whenToUsePt: 'Obrigatório sempre que recolhe dados com pessoas ou informações identificáveis.',
    whenToUseEn: 'Mandatory whenever collecting data from humans or identifiable records.',
    stepsPt: [
      'Explique objetivo, tempo estimado, riscos mínimos e direito de desistir.',
      'Substitua nomes reais por códigos (ex.: P01, P02) no manuscrito.',
      'Guarde ficheiros originais em pasta protegida, separados das chaves de identificação.',
    ],
    stepsEn: [
      'State purpose, duration, minimal risks, and right to withdraw.',
      'Replace real names with codes (e.g., P01, P02) in the manuscript.',
      'Store raw files securely, separate from any identity lookup key.',
    ],
  },
];

export const ABSTRACT_SCAFFOLD_HTML_PT =
  '<p><strong>Resumo:</strong> [Contexto em 1–2 frases sobre o problema real.] O presente estudo tem como objetivo [objetivo geral]. Metodologicamente, adotou-se [tipo de abordagem, técnica de recolha, amostra/corpus e análise]. Os principais resultados indicam [achado principal ou resultado esperado no caso de projeto]. Conclui-se que [síntese de contributo e implicação/limitação principal].</p><p><strong>Palavras-chave:</strong> [termo 1]; [termo 2]; [termo 3]; [termo 4].</p>';

export const ABSTRACT_SCAFFOLD_HTML_EN =
  '<p><strong>Abstract:</strong> [Context in 1–2 sentences framing the real-world problem.] This study aims to [general objective]. Methodologically, it employed [design, collection technique, sample/corpus, and analysis]. Main findings indicate [primary result or expected outcome for proposals]. In conclusion, [key contribution and main implication/limitation].</p><p><strong>Keywords:</strong> [term 1]; [term 2]; [term 3]; [term 4].</p>';

export const CONSENT_SCAFFOLD_HTML_PT =
  '<p><strong>Considerações Éticas:</strong> A recolha de dados respeitou os princípios de participação voluntária, confidencialidade e anonimato. Todos os participantes receberam esclarecimento prévio sobre o objetivo da pesquisa, a duração estimada ([X minutos]) e o direito de desistir em qualquer momento sem prejuízo, formalizando a sua concordância através de consentimento livre e esclarecido. Os registos foram codificados ([ex.: P01–PN]) e armazenados em local seguro com acesso restrito à equipa de investigação.</p>';

export const CONSENT_SCAFFOLD_HTML_EN =
  '<p><strong>Ethical Considerations:</strong> Data collection followed the principles of voluntary participation, confidentiality, and anonymity. All participants received prior information on the study purpose, estimated duration ([X minutes]), and their right to withdraw at any time without penalty, providing informed consent. Records were coded ([e.g., P01–PN]) and stored securely with access restricted to the research team.</p>';

export function getPhaseWeakStrongExample(
  phaseId: AcademicPhaseId,
  areaId: KnowledgeAreaId | undefined,
  locale: UiLocale
): {
  areaId: Exclude<KnowledgeAreaId, 'geral'>;
  weak: string;
  strong: string;
  why: string;
  template: string;
} {
  const targetArea: Exclude<KnowledgeAreaId, 'geral'> =
    !areaId || areaId === 'geral' ? 'educacao' : areaId;
  const item =
    PHASE_WEAK_STRONG_EXAMPLES.find(
      (e) => e.phaseId === phaseId && e.areaId === targetArea
    ) ||
    PHASE_WEAK_STRONG_EXAMPLES.find((e) => e.phaseId === phaseId) ||
    PHASE_WEAK_STRONG_EXAMPLES[0];

  return {
    areaId: item.areaId,
    weak: locale === 'en' ? item.weakEn : item.weakPt,
    strong: locale === 'en' ? item.strongEn : item.strongPt,
    why: locale === 'en' ? item.whyEn : item.whyPt,
    template: locale === 'en' ? item.templateEn : item.templatePt,
  };
}
