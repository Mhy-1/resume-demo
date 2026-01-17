/**
 * Mock Data for Resume AI Demo
 * Comprehensive sample data showcasing the application's capabilities
 */

// Sample profile data for a Senior Software Engineer
export const mockProfile = {
    personalInfo: {
        name: "Alexandra Chen",
        email: "alex.chen@example.com",
        phone: "+1 (555) 123-4567",
        location: "San Francisco, CA",
        linkedin: "linkedin.com/in/alexchen",
        github: "github.com/alexchen",
        website: "alexchen.dev",
        summary: "Senior Software Engineer with 8+ years of experience building scalable web applications and leading high-performing engineering teams. Passionate about clean code, developer experience, and creating products that make a difference."
    },
    certifications: [
        {
            id: 1,
            name: "AWS Solutions Architect - Professional",
            issuer: "Amazon Web Services",
            date: "2024-06",
            credentialId: "AWS-SAP-2024-12345",
            url: "https://aws.amazon.com/verification"
        },
        {
            id: 2,
            name: "Google Cloud Professional Cloud Architect",
            issuer: "Google Cloud",
            date: "2023-11",
            credentialId: "GCP-PCA-2023-67890",
            url: "https://cloud.google.com/certification"
        },
        {
            id: 3,
            name: "Certified Kubernetes Administrator (CKA)",
            issuer: "CNCF",
            date: "2023-08",
            credentialId: "CKA-2023-11111",
            url: "https://www.cncf.io/certification/cka"
        }
    ],
    experience: [
        {
            id: 1,
            title: "Senior Software Engineer",
            company: "TechCorp Innovation",
            location: "San Francisco, CA",
            startDate: "2021-03",
            endDate: null,
            current: true,
            description: "Lead development of cloud-native microservices architecture serving 10M+ daily active users",
            achievements: [
                "Architected and implemented event-driven microservices reducing system latency by 60%",
                "Led migration from monolithic architecture to Kubernetes, improving deployment frequency by 300%",
                "Mentored team of 8 engineers, establishing coding standards and best practices",
                "Reduced infrastructure costs by $500K annually through optimization and auto-scaling strategies"
            ],
            technologies: ["React", "Node.js", "TypeScript", "AWS", "Kubernetes", "PostgreSQL", "Redis", "GraphQL"]
        },
        {
            id: 2,
            title: "Software Engineer",
            company: "DataStream Analytics",
            location: "Seattle, WA",
            startDate: "2018-06",
            endDate: "2021-02",
            current: false,
            description: "Built real-time data processing pipelines and analytics dashboards",
            achievements: [
                "Developed real-time analytics pipeline processing 1M+ events per second",
                "Created interactive data visualization dashboards used by 500+ enterprise clients",
                "Implemented ML-powered anomaly detection reducing incident response time by 45%",
                "Optimized database queries improving report generation speed by 80%"
            ],
            technologies: ["Python", "Apache Kafka", "Spark", "React", "D3.js", "PostgreSQL", "Docker"]
        },
        {
            id: 3,
            title: "Junior Developer",
            company: "StartupHub",
            location: "Austin, TX",
            startDate: "2016-01",
            endDate: "2018-05",
            current: false,
            description: "Full-stack development for early-stage SaaS products",
            achievements: [
                "Built MVP that helped secure $2M seed funding",
                "Developed RESTful APIs serving mobile and web applications",
                "Implemented automated testing achieving 85% code coverage",
                "Collaborated with design team to create intuitive user interfaces"
            ],
            technologies: ["JavaScript", "React", "Node.js", "MongoDB", "Express", "AWS"]
        }
    ],
    projects: [
        {
            id: 1,
            name: "CloudScale - Infrastructure Automation Platform",
            description: "Open-source platform for automated cloud infrastructure management",
            url: "https://github.com/alexchen/cloudscale",
            startDate: "2023-01",
            endDate: null,
            highlights: [
                "2.5K+ GitHub stars and 300+ forks",
                "Used by 50+ companies for infrastructure automation",
                "Featured in AWS re:Invent community showcase"
            ],
            technologies: ["Go", "Terraform", "AWS CDK", "React", "GraphQL"]
        },
        {
            id: 2,
            name: "DevMetrics - Engineering Productivity Dashboard",
            description: "Real-time dashboard for tracking engineering team metrics and DORA indicators",
            url: "https://devmetrics.io",
            startDate: "2022-06",
            endDate: "2023-06",
            highlights: [
                "Integrated with GitHub, Jira, and CI/CD pipelines",
                "Provides actionable insights for engineering leaders",
                "Reduced time-to-deploy by 40% for early adopters"
            ],
            technologies: ["TypeScript", "Next.js", "PostgreSQL", "Chart.js", "Docker"]
        },
        {
            id: 3,
            name: "AI Resume Builder",
            description: "ML-powered resume optimization tool with ATS compatibility checking",
            url: "https://github.com/alexchen/ai-resume",
            startDate: "2024-01",
            endDate: null,
            highlights: [
                "Uses GPT-4 for intelligent content suggestions",
                "ATS score optimization with real-time feedback",
                "Supports multiple resume templates and formats"
            ],
            technologies: ["Python", "FastAPI", "React", "OpenAI API", "PostgreSQL"]
        }
    ],
    education: [
        {
            id: 1,
            degree: "Master of Science in Computer Science",
            institution: "Stanford University",
            location: "Stanford, CA",
            startDate: "2014",
            endDate: "2016",
            gpa: "3.9",
            honors: "Dean's List, Graduate Research Fellowship",
            coursework: ["Distributed Systems", "Machine Learning", "Advanced Algorithms", "Cloud Computing"]
        },
        {
            id: 2,
            degree: "Bachelor of Science in Computer Engineering",
            institution: "University of California, Berkeley",
            location: "Berkeley, CA",
            startDate: "2010",
            endDate: "2014",
            gpa: "3.7",
            honors: "Magna Cum Laude, ACM Programming Competition Winner",
            coursework: ["Data Structures", "Operating Systems", "Computer Architecture", "Software Engineering"]
        }
    ],
    skills: [
        { id: 1, name: "JavaScript/TypeScript", category: "Languages", proficiency: "Expert" },
        { id: 2, name: "Python", category: "Languages", proficiency: "Expert" },
        { id: 3, name: "Go", category: "Languages", proficiency: "Advanced" },
        { id: 4, name: "React/Next.js", category: "Frontend", proficiency: "Expert" },
        { id: 5, name: "Node.js", category: "Backend", proficiency: "Expert" },
        { id: 6, name: "AWS", category: "Cloud", proficiency: "Expert" },
        { id: 7, name: "Kubernetes", category: "DevOps", proficiency: "Advanced" },
        { id: 8, name: "PostgreSQL", category: "Databases", proficiency: "Expert" },
        { id: 9, name: "GraphQL", category: "APIs", proficiency: "Advanced" },
        { id: 10, name: "Docker", category: "DevOps", proficiency: "Expert" },
        { id: 11, name: "Terraform", category: "Infrastructure", proficiency: "Advanced" },
        { id: 12, name: "CI/CD", category: "DevOps", proficiency: "Expert" }
    ],
    awards: [
        {
            id: 1,
            name: "Engineering Excellence Award",
            issuer: "TechCorp Innovation",
            date: "2023",
            description: "Recognized for outstanding technical leadership and innovation"
        },
        {
            id: 2,
            name: "Best Technical Talk",
            issuer: "KubeCon North America",
            date: "2022",
            description: "Presented 'Scaling Kubernetes in Production: Lessons from 10M Users'"
        },
        {
            id: 3,
            name: "Open Source Contributor Award",
            issuer: "GitHub",
            date: "2021",
            description: "Top 100 contributors in cloud infrastructure category"
        }
    ],
    languages: [
        { id: 1, name: "English", proficiency: "Native" },
        { id: 2, name: "Mandarin Chinese", proficiency: "Native" },
        { id: 3, name: "Spanish", proficiency: "Conversational" }
    ],
    industryExperience: [
        { id: 1, industry: "FinTech", years: 3, description: "Payment processing and financial data analytics" },
        { id: 2, industry: "SaaS", years: 5, description: "B2B software platforms and enterprise solutions" },
        { id: 3, industry: "E-commerce", years: 2, description: "High-traffic retail platforms and inventory systems" }
    ]
};

// Sample job descriptions for demo
export const sampleJobDescriptions = [
    {
        id: 1,
        title: "Staff Software Engineer",
        company: "Meta",
        description: `About the Role:
We are looking for a Staff Software Engineer to join our Infrastructure team. You will be responsible for designing and implementing scalable distributed systems that power our products serving billions of users.

Requirements:
- 8+ years of software engineering experience
- Expert-level knowledge of distributed systems and microservices
- Experience with cloud platforms (AWS, GCP, or Azure)
- Strong proficiency in Python, Java, or C++
- Experience with Kubernetes and container orchestration
- Track record of leading technical projects and mentoring engineers
- MS/PhD in Computer Science or related field preferred

Nice to Have:
- Experience with ML infrastructure
- Open source contributions
- Public speaking experience

What We Offer:
- Competitive salary and equity
- Comprehensive health benefits
- Flexible work arrangements
- Professional development budget`
    },
    {
        id: 2,
        title: "Senior Full Stack Developer",
        company: "Stripe",
        description: `About Stripe:
Stripe is a technology company that builds economic infrastructure for the internet. We help millions of businesses accept payments and manage their operations.

The Role:
Join our Developer Experience team to build tools that make it delightful for developers to integrate with Stripe's APIs.

Requirements:
- 5+ years of full-stack development experience
- Strong expertise in React, TypeScript, and Node.js
- Experience building and maintaining APIs at scale
- Excellent understanding of web security best practices
- Experience with PostgreSQL or similar databases
- Strong communication and documentation skills

Bonus Points:
- Experience with payment systems
- Contributions to developer tools or SDKs
- Experience with GraphQL

Benefits:
- Remote-first culture
- Equity participation
- Learning and development stipend
- Wellness programs`
    },
    {
        id: 3,
        title: "Engineering Manager - Platform",
        company: "Airbnb",
        description: `About the Team:
The Platform team at Airbnb builds the foundational infrastructure and tools that enable our engineering organization to move fast while maintaining reliability.

What You'll Do:
- Lead a team of 6-10 engineers building platform infrastructure
- Define technical strategy and roadmap for platform services
- Partner with product and design to deliver exceptional developer experience
- Drive operational excellence and reliability improvements

Requirements:
- 7+ years of software engineering experience
- 2+ years of engineering management experience
- Experience building developer platforms or infrastructure
- Strong technical background in distributed systems
- Excellent communication and stakeholder management skills
- Experience with agile methodologies

What We Value:
- Servant leadership mindset
- Data-driven decision making
- Continuous improvement culture

Compensation:
- Competitive base salary: $250,000 - $350,000
- Annual bonus and equity
- Comprehensive benefits package`
    }
];

// Sample generated resume output
export const mockGeneratedResume = {
    markdown: `# Alexandra Chen
San Francisco, CA | alex.chen@example.com | +1 (555) 123-4567
[LinkedIn](linkedin.com/in/alexchen) | [GitHub](github.com/alexchen) | [Portfolio](alexchen.dev)

## Professional Summary
Results-driven Senior Software Engineer with 8+ years of experience designing and implementing scalable distributed systems. Proven track record of leading technical initiatives that improved system performance by 60% and reduced infrastructure costs by $500K annually. Expert in cloud-native architectures, microservices, and developer experience optimization.

## Technical Skills
**Languages:** JavaScript, TypeScript, Python, Go
**Frontend:** React, Next.js, GraphQL, D3.js
**Backend:** Node.js, Express, FastAPI
**Cloud & DevOps:** AWS (Solutions Architect Professional), GCP, Kubernetes, Docker, Terraform
**Databases:** PostgreSQL, Redis, MongoDB
**Tools:** Git, CI/CD, Kafka, Spark

## Professional Experience

### Senior Software Engineer | TechCorp Innovation
*San Francisco, CA | March 2021 - Present*
- Architected event-driven microservices architecture serving 10M+ daily active users, reducing system latency by 60%
- Led migration from monolithic to Kubernetes-based architecture, improving deployment frequency by 300%
- Mentored team of 8 engineers, establishing coding standards that reduced code review time by 40%
- Implemented auto-scaling strategies reducing annual infrastructure costs by $500K

### Software Engineer | DataStream Analytics
*Seattle, WA | June 2018 - February 2021*
- Developed real-time analytics pipeline processing 1M+ events per second using Kafka and Spark
- Created interactive dashboards used by 500+ enterprise clients, improving user engagement by 45%
- Implemented ML-powered anomaly detection, reducing incident response time by 45%

## Key Projects

### CloudScale - Infrastructure Automation Platform
- Open-source platform with 2.5K+ GitHub stars, used by 50+ companies
- Featured in AWS re:Invent community showcase
- Built with Go, Terraform, AWS CDK, React, and GraphQL

### DevMetrics - Engineering Productivity Dashboard
- Real-time DORA metrics tracking integrated with GitHub, Jira, and CI/CD
- Reduced time-to-deploy by 40% for early adopter organizations

## Education

**Master of Science in Computer Science** | Stanford University | 2016
- GPA: 3.9 | Dean's List, Graduate Research Fellowship

**Bachelor of Science in Computer Engineering** | UC Berkeley | 2014
- GPA: 3.7 | Magna Cum Laude, ACM Programming Competition Winner

## Certifications
- AWS Solutions Architect - Professional (2024)
- Google Cloud Professional Cloud Architect (2023)
- Certified Kubernetes Administrator (2023)

## Awards & Recognition
- Engineering Excellence Award, TechCorp Innovation (2023)
- Best Technical Talk, KubeCon North America (2022)
- GitHub Open Source Contributor Award (2021)`,
    matchScore: 92,
    aiMatchAnalysis: {
        strengths: [
            "Extensive distributed systems experience matches job requirements",
            "Strong cloud expertise with relevant certifications (AWS, GCP)",
            "Proven leadership experience mentoring engineering teams",
            "Track record of quantifiable impact on system performance"
        ],
        matched_requirements: [
            "8+ years of software engineering experience",
            "Expert knowledge of distributed systems and microservices",
            "Experience with AWS and GCP cloud platforms",
            "Kubernetes expertise with CKA certification",
            "Track record of leading technical projects",
            "Experience mentoring engineers"
        ],
        gaps: [
            "Could highlight more ML infrastructure experience",
            "Consider adding specific C++ or Java projects if applicable"
        ],
        recommendations: [
            "Emphasize KubeCon speaking experience for public speaking requirement",
            "Highlight open source contributions more prominently",
            "Consider adding ML-related achievements if available"
        ]
    },
    downloadUrl: "/demo/download/resume.docx",
    pdfPreviewUrl: "/demo/preview/resume.pdf"
};

// Sample resume history
export const mockResumeHistory = [
    {
        id: 1,
        job_title: "Staff Software Engineer at Meta",
        template: "professional",
        match_score: 92,
        created_at: "2026-01-15T10:30:00Z",
        job_description: "Staff Software Engineer position focused on distributed systems..."
    },
    {
        id: 2,
        job_title: "Senior Full Stack Developer at Stripe",
        template: "modern",
        match_score: 88,
        created_at: "2026-01-14T14:45:00Z",
        job_description: "Senior Full Stack Developer for Developer Experience team..."
    },
    {
        id: 3,
        job_title: "Engineering Manager at Airbnb",
        template: "professional",
        match_score: 85,
        created_at: "2026-01-12T09:15:00Z",
        job_description: "Engineering Manager - Platform team leadership role..."
    },
    {
        id: 4,
        job_title: "Principal Engineer at Netflix",
        template: "creative",
        match_score: 90,
        created_at: "2026-01-10T16:20:00Z",
        job_description: "Principal Engineer for streaming infrastructure..."
    },
    {
        id: 5,
        job_title: "Tech Lead at Shopify",
        template: "modern",
        match_score: 87,
        created_at: "2026-01-08T11:00:00Z",
        job_description: "Tech Lead for e-commerce platform services..."
    }
];

// Sample history stats
export const mockHistoryStats = {
    total_resumes: 12,
    avg_match_score: 88.5,
    resumes_this_month: 5,
    top_match_score: 95
};

// Sample selection preview
export const mockSelectionPreview = {
    experience: [
        { title: "Senior Software Engineer", company: "TechCorp Innovation" },
        { title: "Software Engineer", company: "DataStream Analytics" }
    ],
    projects: [
        { name: "CloudScale - Infrastructure Automation Platform" },
        { name: "DevMetrics - Engineering Productivity Dashboard" }
    ],
    skills: [
        { name: "JavaScript/TypeScript" },
        { name: "Python" },
        { name: "AWS" },
        { name: "Kubernetes" },
        { name: "React/Next.js" }
    ],
    certifications: [
        { name: "AWS Solutions Architect - Professional" },
        { name: "Certified Kubernetes Administrator (CKA)" }
    ]
};

// Templates available
export const mockTemplates = [
    { name: "professional", label: "Professional", description: "Clean, traditional format ideal for corporate roles" },
    { name: "modern", label: "Modern", description: "Contemporary design with balanced white space" },
    { name: "creative", label: "Creative", description: "Stand out with unique formatting and style" }
];
