/**
 * Terms that postings ask for. A posting is searched for these first. They are written the way they
 * are shown; a leading "=" means the term is also an everyday word, so its capitals have to match.
 */
const list = `
JavaScript, TypeScript, Python, Java, Kotlin, =Swift, Objective-C, C++, C#, .NET, ASP.NET, =Go, Golang, =Rust, =Ruby, Ruby on Rails, PHP, Laravel, =Scala, =Elixir, =R, MATLAB, =Bash, PowerShell, =Dart, =Flutter,
HTML, CSS, Sass, Tailwind, =React, React Native, Next.js, Vue, Vue.js, Nuxt, =Angular, Svelte, Redux, jQuery, =Node, Node.js, =Express, NestJS, Django, =Flask, FastAPI, =Spring, Spring Boot, GraphQL, =REST, =REST API, gRPC, WebSockets, WebGL, Three.js, D3, Webpack, Vite, =Jest, Vitest, =Cypress, =Playwright, Selenium, =Storybook,
SQL, NoSQL, PostgreSQL, Postgres, MySQL, SQL Server, =Oracle, MongoDB, Redis, Elasticsearch, =Cassandra, DynamoDB, =Snowflake, BigQuery, =Redshift, Databricks, =Spark, Kafka, RabbitMQ, Airflow, dbt, ETL, Hadoop, pandas, NumPy, PyTorch, TensorFlow, scikit-learn, machine learning, deep learning, NLP, computer vision, data engineering, data modeling, data warehouse, data analysis, data visualization, statistics, A/B testing, Tableau, Power BI, =Looker,
AWS, Azure, GCP, Google Cloud, Docker, Kubernetes, Terraform, =Ansible, =Helm, Linux, Nginx, CI/CD, GitHub Actions, GitLab, Jenkins, Git, DevOps, SRE, observability, Prometheus, Grafana, Datadog, microservices, serverless, distributed systems, system design, API design, cloud architecture, cybersecurity, penetration testing, ISO 27001, SOC 2, GDPR, PDPL,
Figma, =Sketch, Adobe XD, Photoshop, =Illustrator, InDesign, After Effects, =Framer, Webflow, design system, design tokens, interaction design, visual design, product design, service design, UX, UI, UX writing, UX research, user research, usability testing, usability tests, prototyping, wireframing, information architecture, accessibility, WCAG, responsive design, typography, motion design, design thinking, journey mapping,
product management, product strategy, roadmap, stakeholder management, project management, program management, Agile, Scrum, Kanban, Jira, =Confluence, OKRs, PMP, =Lean, Six Sigma, change management, risk management, budgeting, forecasting, financial analysis, financial modeling, accounting, IFRS, GAAP, auditing, payroll, procurement, supply chain, logistics, inventory management, SAP, Salesforce, HubSpot, CRM, ERP, NetSuite, Oracle ERP,
SEO, SEM, Google Analytics, Google Ads, content strategy, copywriting, email marketing, social media, brand strategy, market research, sales, business development, account management, customer success, customer service, negotiation, public speaking, technical writing, payments, checkout, fintech, e-commerce, healthcare, recruiting, onboarding, training, mentoring, leadership, team leadership, cross-functional,
=Excel, =PowerPoint, Microsoft Office, Google Workspace, =Notion, =Slack, AutoCAD, SolidWorks, Revit, BIM, HVAC, PLC, SCADA, quality assurance, quality control, ISO 9001, HSE,
English, Arabic, Spanish, French, German, Mandarin, Hindi, Urdu,
تحليل البيانات, هندسة البيانات, علم البيانات, تعلم الآلة, الذكاء الاصطناعي, قواعد البيانات, مستودع بيانات, نمذجة البيانات, ذكاء الأعمال, الأمن السيبراني, الحوسبة السحابية, تطوير البرمجيات, تطوير الويب, تطبيقات الجوال, تصميم واجهات المستخدم, تجربة المستخدم, أبحاث المستخدمين, نظام تصميم, التصميم الجرافيكي, إدارة المشاريع, إدارة المنتجات, إدارة المخاطر, إدارة التغيير, إدارة الفرق, قيادة الفرق, التخطيط الاستراتيجي, المدفوعات, التجارة الإلكترونية, التقنية المالية, المحاسبة, التدقيق, التحليل المالي, الموازنات, الموارد البشرية, التوظيف, المشتريات, سلاسل الإمداد, الخدمات اللوجستية, خدمة العملاء, المبيعات, التسويق الرقمي, كتابة المحتوى, تحسين محركات البحث, العلاقات العامة, الجودة, السلامة, التدريب, مهارات التواصل, العمل الجماعي, اللغة الإنجليزية, اللغة العربية, الإنجليزية, نظام حماية البيانات الشخصية
`;

export interface Skill {
  readonly name: string;
  readonly exactCase: boolean;
}

export const skills: readonly Skill[] = list
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => ({ name: entry.replace(/^=/, ''), exactCase: entry.startsWith('=') }));
