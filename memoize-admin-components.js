#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const components = [
    'src/components/admin/AdminDisputes.tsx',
    'src/components/admin/AdminProviders.tsx',
    'src/components/admin/AdminSecurity.tsx',
    'src/components/admin/AdminUsers.tsx',
    'src/components/admin/AdminPayouts.tsx',
    'src/components/admin/AdminOverview.tsx',
    'src/components/admin/AdminServices.tsx',
    'src/components/admin/AdminPlatform.tsx',
    'src/components/admin/AdminSubscriptions.tsx'
];

components.forEach(file => {
    const fullPath = path.join(__dirname, file);
    let content = fs.readFileSync(fullPath, 'utf8');

    // Skip if already has memo
    if (content.includes('React.memo') || content.includes('= memo(')) {
        console.log(`✓ ${file} already memoized`);
        return;
    }

    // Add React import if not present
    if (!content.includes('import') || !content.includes('react')) {
        content = `import { memo } from 'react';\n` + content;
    } else if (content.includes('import') && content.includes('react') && !content.includes('memo')) {
        // Add memo to existing React import
        content = content.replace(
            /from ['"]react['"]/,
            (match) => {
                const line = content.split('\n').find(l => l.includes(match));
                if (line.includes('{')) {
                    // Has named imports, add memo
                    return match.replace('{', '{ memo,');
                } else {
                    // Default import only, add named import
                    return `, { memo } ${match}`;
                }
            }
        );
    }

    // Find the component name
    const funcMatch = content.match(/export default function (\w+)/);
    if (!funcMatch) {
        console.log(`✗ ${file} - couldn't find component`);
        return;
    }

    const componentName = funcMatch[1];

    // Replace export with memoized version
    content = content.replace(
        `export default function ${componentName}`,
        `const ${componentName} = memo(function ${componentName}`
    );

    // Add closing parenthesis and export at the end
    const lastBraceIndex = content.lastIndexOf('}');
    content = content.slice(0, lastBraceIndex + 1) + ');\n\nexport default ' + componentName + ';\n';

    fs.writeFileSync(fullPath, content);
    console.log(`✓ ${file} memoized`);
});

console.log('\nDone! All admin components are now memoized.');