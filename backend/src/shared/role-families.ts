// ============================================================================
// SEMANTIC ROLE FAMILIES
// Maps a canonical role to all acceptable title variations.
// When a user searches for "AI Engineer", any candidate whose current title
// contains one of the synonyms is considered a role match.
// ============================================================================

export const ROLE_FAMILIES: Record<string, string[]> = {
  'ai engineer': [
    'ai engineer', 'artificial intelligence engineer', 'machine learning engineer',
    'ml engineer', 'applied ai', 'llm engineer', 'generative ai engineer',
    'ai research engineer', 'deep learning engineer', 'ai/ml engineer',
    'nlp engineer', 'computer vision engineer',
  ],
  'data scientist': [
    'data scientist', 'applied scientist', 'research scientist',
    'data science', 'ml scientist', 'machine learning scientist',
  ],
  'software engineer': [
    'software engineer', 'software developer', 'sde', 'software development engineer',
  ],
  'backend developer': [
    'backend developer', 'backend engineer', 'back-end developer',
    'back-end engineer', 'server-side engineer', 'api developer',
  ],
  'frontend developer': [
    'frontend developer', 'frontend engineer', 'front-end developer',
    'front-end engineer', 'ui developer', 'ui engineer',
  ],
  'full stack': [
    'full stack', 'fullstack', 'full-stack developer', 'full-stack engineer',
    'full stack developer', 'full stack engineer',
  ],
  'devops engineer': [
    'devops engineer', 'devops', 'site reliability engineer', 'sre',
    'platform engineer', 'infrastructure engineer', 'cloud engineer',
  ],
  'data engineer': [
    'data engineer', 'data infrastructure engineer', 'etl developer',
    'big data engineer', 'data platform engineer',
  ],
  'product manager': [
    'product manager', 'product lead', 'product owner', 'pm',
    'group product manager',
  ],
  'java developer': [
    'java developer', 'java engineer', 'java programmer',
    'j2ee developer', 'spring developer',
  ],
  'react developer': [
    'react developer', 'react engineer', 'react.js developer',
    'reactjs developer', 'react frontend',
  ],
  'python developer': [
    'python developer', 'python engineer', 'python programmer',
    'django developer', 'flask developer',
  ],
  'mobile developer': [
    'mobile developer', 'mobile engineer', 'ios developer',
    'android developer', 'flutter developer', 'react native developer',
  ],
  'qa engineer': [
    'qa engineer', 'quality assurance engineer', 'test engineer',
    'sdet', 'automation engineer', 'quality engineer',
  ],
  'cloud engineer': [
    'cloud engineer', 'cloud architect', 'aws engineer',
    'azure engineer', 'gcp engineer', 'cloud infrastructure engineer',
  ],
};

export const COMMON_SKILLS: string[] = [
  'python', 'java', 'javascript', 'typescript', 'react', 'angular', 'vue',
  'node', 'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'sql', 'nosql',
  'mongodb', 'tensorflow', 'pytorch', 'machine learning', 'deep learning',
  'nlp', 'llm', 'langchain', 'scala', 'go', 'rust', 'c++', 'c#', '.net',
  'spring', 'django', 'flask', 'fastapi', 'graphql', 'rest api', 'microservices',
];

export const KNOWN_COMPANIES: string[] = [
  'amazon', 'google', 'microsoft', 'tcs', 'apple', 'netflix', 'meta',
  'facebook', 'uber', 'tesla', 'infosys', 'wipro', 'ibm', 'oracle',
  'salesforce', 'adobe', 'spotify', 'airbnb', 'stripe', 'nvidia',
];
