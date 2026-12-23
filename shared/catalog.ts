/**
 * Catálogo do produto: quais apps existem, quais recursos cada um aceita
 * e quais variáveis de ambiente o projeto gerado precisa.
 * Fonte única usada pela interface, pelo servidor, pelo compositor e pelos testes.
 */

export type AppId = 'store' | 'menu' | 'booking' | 'services' | 'blog' | 'travel';
export type FeatureId = 'payments' | 'assistant';

export interface EnvVar {
  name: string;
  description: string;
  /** Onde a variável é configurada no projeto gerado. */
  where: 'next' | 'convex';
}

export interface FeatureDefinition {
  id: FeatureId;
  label: string;
  /** Texto específico de cada app, explicando o que o recurso faz nele. */
  perApp: Partial<Record<AppId, string>>;
  dependencies: Record<string, string>;
  env: EnvVar[];
}

/** Como o app chama os itens do catálogo gerado pela IA. */
export interface CatalogDefinition {
  one: string;
  many: string;
  /** Função Convex que insere os itens iniciais. */
  seed: string;
  /** Orientação extra para o agente curador. */
  hint: string;
  /** Exemplos de campos extras para o prompt. */
  fieldExamples: string;
  withStock: boolean;
  withDuration: boolean;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  tagline: string;
  description: string;
  /** Pastas de templates/ aplicadas em ordem, depois de _shared (a última é a do próprio app). */
  layers: string[];
  /** "both" quando o template aceita paleta clara ou escura. */
  themes: 'dark' | 'both';
  /** Nome padrão do pacote gerado (vira o nome da pasta do projeto). */
  defaultSlug: string;
  stack: string[];
  /** Presente quando o app recebe um catálogo gerado pela IA. */
  catalog?: CatalogDefinition;
  /** Se o app gerado chama a Gemini enquanto roda (precisa de GEMINI_API_KEY). */
  usesAiAtRuntime: boolean;
  /** Palavras que indicam este app quando a escolha é feita sem IA. */
  keywords: string[];
  /** Exemplo exibido no campo "para quê". */
  purposePlaceholder: string;
  features: FeatureId[];
}

export const BASE_ENV: EnvVar[] = [
  { name: 'NEXT_PUBLIC_CONVEX_URL', description: 'URL do deployment Convex (criada por `npx convex dev`).', where: 'next' },
  { name: 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', description: 'Chave pública do Clerk (dashboard.clerk.com → API Keys).', where: 'next' },
  { name: 'CLERK_SECRET_KEY', description: 'Chave secreta do Clerk.', where: 'next' },
  { name: 'CLERK_JWT_ISSUER_DOMAIN', description: 'Issuer do JWT template "convex" no Clerk.', where: 'convex' },
  { name: 'ADMIN_USER_IDS', description: 'IDs de usuário Clerk (separados por vírgula) com acesso ao painel admin.', where: 'convex' },
];

/** Só para apps que usam IA em tempo de execução (blog e planejador). */
export const AI_RUNTIME_ENV: EnvVar[] = [
  { name: 'GEMINI_API_KEY', description: 'Chave da API Gemini (aistudio.google.com) usada pelos recursos de IA do app.', where: 'convex' },
  { name: 'GEMINI_MODEL', description: 'Opcional. Modelo de texto da Gemini (padrão: gemini-3.8-flash).', where: 'convex' },
];

export const FEATURES: Record<FeatureId, FeatureDefinition> = {
  payments: {
    id: 'payments',
    label: 'Pagamentos com Stripe',
    perApp: {
      store: 'Checkout real com Stripe (cartão, Pix e demais métodos ativos na sua conta). O pedido só é confirmado quando o Stripe aprova o pagamento (webhook); o estoque fica reservado por 30 min e volta se o pagamento expirar.',
      blog: 'Assinatura mensal "Apoiador" via Stripe para monetizar o blog. O webhook mantém o status do assinante sincronizado e o portal do Stripe permite cancelar.',
      menu: 'O cliente pode pagar o pedido online (cartão, Pix e demais métodos da sua conta Stripe). O pedido só entra na cozinha depois da confirmação do pagamento.',
      booking: 'O cliente paga o serviço ao reservar. O horário fica bloqueado por 30 min e volta para a agenda se o pagamento não for concluído.',
      travel: 'Plano Premium mensal via Stripe. No plano grátis o usuário salva até 3 roteiros; no Premium, ilimitado.',
    },
    dependencies: { stripe: '^18.5.0' },
    env: [
      { name: 'STRIPE_SECRET_KEY', description: 'Chave secreta do Stripe (use sk_test_ para testar).', where: 'convex' },
      { name: 'STRIPE_WEBHOOK_SECRET', description: 'Segredo do webhook apontando para https://<deployment>.convex.site/stripe/webhook.', where: 'convex' },
      { name: 'SITE_URL', description: 'URL pública do app (ex.: http://localhost:3000), usada nos retornos do checkout.', where: 'convex' },
    ],
  },
  assistant: {
    id: 'assistant',
    label: 'Atendente com IA',
    perApp: {
      menu: 'Um chat no site que conhece o cardápio: sugere pratos, responde sobre ingredientes e preços e só fala do que está à venda.',
      booking: 'Um chat no site que conhece os serviços: ajuda a escolher, informa duração e preço e leva o cliente para a agenda.',
      services: 'Um chat no site que tira dúvidas sobre os serviços e leva o visitante para o pedido de orçamento.',
    },
    dependencies: {},
    env: AI_RUNTIME_ENV,
  },
};

const STACK = ['Next.js 15', 'Convex', 'Clerk', 'TypeScript'];

export const APPS: Record<AppId, AppDefinition> = {
  store: {
    id: 'store',
    name: 'Loja virtual',
    tagline: 'E-commerce com catálogo, carrinho, pedidos e painel admin',
    description: 'Catálogo com campos próprios do seu negócio, carrinho persistente, checkout, histórico de pedidos, avaliações e painel administrativo.',
    layers: ['_upload', 'store'],
    themes: 'dark',
    defaultSlug: 'minha-loja',
    stack: STACK,
    catalog: {
      one: 'produto',
      many: 'produtos',
      seed: 'products:seed',
      hint: 'Produtos físicos que esta loja venderia pela internet.',
      fieldExamples: 'café → "Torra" e "Peso" em g; roupas → "Tecido"; vinhos → "Uva" e "Safra"',
      withStock: true,
      withDuration: false,
    },
    usesAiAtRuntime: false,
    keywords: ['loja', 'vender', 'venda', 'produto', 'e-commerce', 'ecommerce', 'roupa', 'acessorio', 'estoque', 'frete'],
    purposePlaceholder: 'Ex.: loja de cafés especiais torrados em Santa Maria, com grãos, métodos de preparo e acessórios.',
    features: ['payments'],
  },
  menu: {
    id: 'menu',
    name: 'Cardápio e delivery',
    tagline: 'Pedidos online com a cozinha em tempo real',
    description: 'Cardápio por categoria, sacola, entrega ou retirada, acompanhamento do pedido ao vivo e painel da cozinha que atualiza sozinho.',
    layers: ['_upload', '_modern', 'menu'],
    themes: 'both',
    defaultSlug: 'meu-cardapio',
    stack: STACK,
    catalog: {
      one: 'prato',
      many: 'pratos',
      seed: 'catalog:seed',
      hint: 'Itens de cardápio (pratos, lanches, bebidas, sobremesas) em 2 a 4 categorias, na ordem em que o cliente pediria.',
      fieldExamples: 'hamburgueria → "Ponto da carne"; pizzaria → "Fatias"; vegano → "Contém"',
      withStock: false,
      withDuration: false,
    },
    usesAiAtRuntime: false,
    keywords: ['restaurante', 'cardapio', 'delivery', 'pizza', 'pizzaria', 'hamburguer', 'hamburgueria', 'lanche', 'lanchonete', 'marmita', 'comida', 'cafeteria', 'padaria', 'confeitaria', 'doceria', 'sushi', 'bar', 'acai', 'prato'],
    purposePlaceholder: 'Ex.: hamburgueria artesanal de bairro em Porto Alegre, com smash burgers, porções e entrega à noite.',
    features: ['payments', 'assistant'],
  },
  booking: {
    id: 'booking',
    name: 'Agendamento online',
    tagline: 'Agenda de horários sem conflito e sem troca de mensagens',
    description: 'O cliente escolhe serviço, dia e horário livre. A agenda respeita a duração de cada serviço e o seu expediente, e nunca aceita dois clientes no mesmo horário.',
    layers: ['_upload', '_modern', 'booking'],
    themes: 'both',
    defaultSlug: 'minha-agenda',
    stack: STACK,
    catalog: {
      one: 'serviço',
      many: 'serviços',
      seed: 'catalog:seed',
      hint: 'Serviços com hora marcada. Informe "durationMinutes" realista (múltiplo de 15, entre 15 e 240) para cada um.',
      fieldExamples: 'barbearia → "Inclui"; clínica → "Preparo"; estúdio de tatuagem → "Tamanho"',
      withStock: false,
      withDuration: true,
    },
    usesAiAtRuntime: false,
    keywords: ['agendar', 'agendamento', 'agenda', 'horario', 'marcar', 'reserva', 'barbearia', 'barbeiro', 'salao', 'cabelo', 'manicure', 'clinica', 'consulta', 'dentista', 'psicologa', 'psicologo', 'terapia', 'massagem', 'estetica', 'tatuagem', 'personal', 'aula', 'banho e tosa', 'pet shop'],
    purposePlaceholder: 'Ex.: barbearia clássica em Curitiba, com corte, barba e tratamento, atendendo de terça a sábado.',
    features: ['payments', 'assistant'],
  },
  services: {
    id: 'services',
    name: 'Serviços e orçamentos',
    tagline: 'Site que transforma visita em pedido de orçamento',
    description: 'Página de vendas do seu serviço, formulário de orçamento sem cadastro e um funil de clientes para acompanhar cada contato até fechar.',
    layers: ['_upload', '_modern', 'services'],
    themes: 'both',
    defaultSlug: 'meus-servicos',
    stack: STACK,
    catalog: {
      one: 'serviço',
      many: 'serviços',
      seed: 'catalog:seed',
      hint: 'Serviços vendidos por orçamento. O preço é o valor inicial ("a partir de").',
      fieldExamples: 'fotógrafo → "Entrega" em dias; reforma → "Garantia" em meses; consultoria → "Formato"',
      withStock: false,
      withDuration: false,
    },
    usesAiAtRuntime: false,
    keywords: ['orcamento', 'servico', 'portfolio', 'freelancer', 'agencia', 'fotografo', 'fotografa', 'fotografia', 'reforma', 'arquitetura', 'arquiteta', 'arquiteto', 'advogado', 'advogada', 'consultoria', 'marcenaria', 'eletricista', 'landing', 'evento', 'casamento', 'design'],
    purposePlaceholder: 'Ex.: estúdio de fotografia de casamentos no litoral catarinense, com ensaios e cobertura completa.',
    features: ['assistant'],
  },
  blog: {
    id: 'blog',
    name: 'Blog de anime e games',
    tagline: 'Blog com posts gerados por IA a partir da API Jikan e FreeToGame',
    description: 'Posts sobre animes da temporada e jogos gratuitos, recomendações com IA, chatbot e painel admin para gerar e editar conteúdo.',
    layers: ['blog'],
    themes: 'dark',
    defaultSlug: 'meu-blog',
    stack: ['Next.js 15', 'Convex', 'Clerk', 'Gemini', 'TypeScript'],
    usesAiAtRuntime: true,
    keywords: ['blog', 'anime', 'manga', 'game', 'jogo', 'post', 'review', 'otaku'],
    purposePlaceholder: 'Ex.: blog de reviews de animes da temporada com foco em ação e ficção científica.',
    features: ['payments'],
  },
  travel: {
    id: 'travel',
    name: 'Planejador de viagens',
    tagline: 'Roteiros de viagem gerados por IA, salvos por usuário',
    description: 'O usuário informa destino, dias, orçamento e estilo; a IA monta o roteiro dia a dia, que fica salvo na conta. Inclui chat de dúvidas.',
    layers: ['travel'],
    themes: 'dark',
    defaultSlug: 'meu-planejador',
    stack: ['Next.js 15', 'Convex', 'Clerk', 'Gemini', 'TypeScript'],
    usesAiAtRuntime: true,
    keywords: ['viagem', 'viajar', 'roteiro', 'turismo', 'destino', 'excursao', 'mochilao'],
    purposePlaceholder: 'Ex.: agência de turismo de aventura na serra gaúcha para casais e pequenos grupos.',
    features: ['payments'],
  },
};

export const APP_LIST: AppDefinition[] = Object.values(APPS);

export const envFor = (app: AppId, features: FeatureId[]): EnvVar[] => {
  const vars = [
    ...BASE_ENV,
    ...(APPS[app].usesAiAtRuntime ? AI_RUNTIME_ENV : []),
    ...features.filter((f) => APPS[app].features.includes(f)).flatMap((f) => FEATURES[f].env),
  ];
  return [...new Map(vars.map((v) => [v.name, v])).values()];
};
