# ProfileManager Component Implementation

This document describes the ProfileManager and Sidebar components that have been created for the resume-ai frontend application.

## Files Created

### Core Components
1. `/src/components/ProfileManager/ProfileManager.js` - Main profile management container
2. `/src/components/ProfileManager/Sidebar.js` - Navigation sidebar component

### Section Components
Located in `/src/components/ProfileManager/sections/`:
- `PersonalInfo.js` - Personal information management
- `Certifications.js` - Certifications management
- `Experience.js` - Work experience management
- `Projects.js` - Projects management
- `Education.js` - Education management
- `Skills.js` - Skills management with importance ratings
- `Awards.js` - Awards and recognition management

### Services
- `/src/services/api.js` - Centralized API service with all profile and resume endpoints

### Styles
- `/src/styles/Profile.css` - Complete styling for ProfileManager and all sections

## Architecture Overview

### ProfileManager Component
The main container that:
- Manages active section state
- Loads full profile data from API
- Handles section navigation
- Calculates item counts for sidebar badges
- Passes profile data and refresh callback to sections

### Sidebar Component
Navigation sidebar that displays:
- All available profile sections with icons
- Active section highlighting
- Item count badges for each section
- Responsive design (horizontal on mobile)

### Section Components
Each section follows a consistent pattern:
- Display mode showing items in cards
- Add/Edit form for creating/updating items
- Delete functionality with confirmation
- Empty state when no items exist
- Consistent styling and interactions

## API Integration

The `api.js` service provides a centralized interface for all API calls:

```javascript
// Profile endpoints
profileApi.getFullProfile()
profileApi.updatePersonalInfo(data)
profileApi.getCertifications()
profileApi.createCertification(data)
// ... and more for each section
```

All API calls:
- Use environment variable for API URL (defaults to localhost:8000)
- Include proper error handling
- Return consistent response format
- Use JSON content type

## Usage

### Import and Use ProfileManager

```javascript
import ProfileManager from './components/ProfileManager/ProfileManager';

function App() {
    return (
        <div className="app">
            <ProfileManager />
        </div>
    );
}
```

### Environment Configuration

Set the API URL in your `.env` file:
```
REACT_APP_API_URL=http://localhost:8000/api
```

## Features

### Personal Information
- Edit mode for updating personal details
- Fields: name, email, phone, location, summary
- Single card display with edit button

### Certifications
- Add multiple certifications
- Fields: name, issuer, date, credential ID/URL
- Card-based display with edit/delete actions

### Experience
- Track work history
- Fields: company, position, location, dates, description, responsibilities
- Comprehensive card display

### Projects
- Manage personal and professional projects
- Fields: title, description, technologies (tags), dates, project link
- Technology tags display
- External link support

### Education
- Educational background tracking
- Fields: degree, institution, location, dates, GPA, achievements
- Achievement list display

### Skills
- Categorized skill management
- Fields: category, skills (comma-separated), importance (1-5 stars)
- Visual importance indicator
- Tag-based skill display

### Awards
- Recognition and awards tracking
- Fields: title, issuer, date, description
- Formatted date display

## Styling

The Profile.css provides comprehensive styling:
- Dark theme matching existing app design
- Responsive layout (desktop and mobile)
- Smooth transitions and hover effects
- Form styling with focus states
- Empty state designs
- Card-based layouts
- Tag components
- Icon buttons
- Modal support (for future enhancements)

### CSS Variables Used
All styles use the existing CSS variables from ResumeForm.css:
- `--bg-primary`, `--bg-secondary`, `--bg-tertiary`
- `--text-primary`, `--text-secondary`, `--text-muted`
- `--accent-primary`, `--accent-hover`, `--accent-glow`
- `--success`, `--error`, `--border`, `--shadow`

## Responsive Design

### Desktop (900px+)
- Sidebar on the left (260px width)
- Content area on the right (flexible)
- Vertical navigation

### Tablet/Mobile (< 900px)
- Sidebar becomes full width
- Horizontal navigation with wrapped items
- Stacked layout

### Mobile (< 600px)
- Single column forms
- Full-width buttons
- Optimized spacing

## Component Communication

```
ProfileManager (State Management)
    ↓
    ├─ Sidebar (Navigation)
    │   └─ Section buttons with counts
    │
    └─ Active Section Component
        ├─ Uses profile data from parent
        └─ Calls onRefresh after mutations
            └─ Triggers ProfileManager.loadProfile()
                └─ Updates all sections and counts
```

## API Response Format Expected

The components expect API responses in this format:

```javascript
// Full Profile
{
    "data": {
        "personal": { name, email, phone, location, summary },
        "certifications": [{ id, name, issuer, date, credential_url }],
        "experience": [{ id, company, position, ... }],
        "projects": [{ id, title, description, ... }],
        "education": [{ id, degree, institution, ... }],
        "skills": [{ id, category, skills: [], importance }],
        "awards": [{ id, title, issuer, date, description }]
    }
}
```

## Next Steps

To integrate with your backend:

1. Ensure backend API endpoints match the structure in `api.js`
2. Update `REACT_APP_API_URL` in `.env` to point to your backend
3. Verify response formats match expected structure
4. Add authentication tokens to API calls if needed
5. Test all CRUD operations

## Customization

To add a new section:

1. Create section component in `/sections/`
2. Add section definition to `sections` array in ProfileManager
3. Add new icon to Sidebar icons object
4. Add case in ProfileManager's `renderSection()` switch
5. Add API methods to `api.js`
6. Update count calculation in `getCounts()`

## Notes

- All components use functional components with hooks
- Form state is managed locally in each section
- API errors are logged to console (add user-facing error handling as needed)
- Delete operations require user confirmation
- All forms include proper validation
- Empty states guide users to add content

## File Paths Reference

```
/Users/msharydajam/Documents/GitHub/resume-ai/frontend/src/
├── components/
│   └── ProfileManager/
│       ├── ProfileManager.js
│       ├── Sidebar.js
│       └── sections/
│           ├── PersonalInfo.js
│           ├── Certifications.js
│           ├── Experience.js
│           ├── Projects.js
│           ├── Education.js
│           ├── Skills.js
│           └── Awards.js
├── services/
│   └── api.js
└── styles/
    └── Profile.css
```
