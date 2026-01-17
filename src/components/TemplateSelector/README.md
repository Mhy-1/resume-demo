# TemplateSelector Component

A React component for selecting resume templates with a dark-themed, card-based UI.

## Features

- Fetches available templates from the API
- Displays templates in a responsive grid layout
- Shows visual highlight for the currently selected template
- Includes loading and error states with fallback to default templates
- Fully keyboard accessible
- Matches the application's dark theme (#1a1a2e background, #16213e cards)

## Usage

```javascript
import TemplateSelector from './components/TemplateSelector';

function MyComponent() {
    const [selectedTemplate, setSelectedTemplate] = useState('professional');

    return (
        <TemplateSelector
            selectedTemplate={selectedTemplate}
            onChange={setSelectedTemplate}
            className="my-custom-class"
        />
    );
}
```

## Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `selectedTemplate` | string | Yes | - | Currently selected template name |
| `onChange` | function | Yes | - | Callback function when template is selected. Receives template name as argument. |
| `className` | string | No | '' | Additional CSS classes to apply to the component |

## API Integration

The component uses the `templateApi` service from `src/services/api.js`:

- `templateApi.getTemplates()` - Fetches list of available templates
- `templateApi.getTemplate(name)` - Fetches a specific template (not used by component but available)

## Template Object Structure

Each template object should have:

```javascript
{
    name: string,              // Unique identifier (e.g., 'professional')
    displayName: string,       // Human-readable name (e.g., 'Professional')
    description: string,       // Template description
    preview: string | null     // URL to preview image (optional)
}
```

## Error Handling

- If the API fails, the component automatically falls back to three default templates:
  - Professional
  - Modern
  - Creative
- A warning message is displayed at the bottom when using fallback templates
- Loading state is shown while fetching templates

## Styling

The component uses CSS custom properties for theming:

- `--bg-primary`: #0f172a (dark background)
- `--bg-secondary`: #1e293b (card background)
- `--text-primary`: #f1f5f9 (primary text)
- `--text-secondary`: #cbd5e1 (secondary text)
- `--text-muted`: #94a3b8 (muted text)
- `--accent-primary`: #6366f1 (primary accent color)
- `--border`: #334155 (border color)
- `--error`: #ef4444 (error color)

## Responsive Breakpoints

- Desktop: 3 columns (min-width: 901px)
- Tablet: 2-3 columns (600px - 900px)
- Mobile: 1 column (max-width: 600px)

## Accessibility

- Fully keyboard navigable (Tab, Enter, Space)
- Proper ARIA roles and labels
- Focus indicators for keyboard navigation
- Semantic HTML structure

## Integration Example with ResumeForm

```javascript
import { useState } from 'react';
import TemplateSelector from './components/TemplateSelector';

function ResumeForm() {
    const [template, setTemplate] = useState('professional');

    return (
        <div className="resume-form">
            <TemplateSelector
                selectedTemplate={template}
                onChange={setTemplate}
            />

            {/* Rest of your form */}
            <button onClick={() => generateResume(template)}>
                Generate Resume
            </button>
        </div>
    );
}
```
