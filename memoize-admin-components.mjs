#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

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
    const fullPath = join(__dirname, file);
    let content = readFileSync(fullPath, 'utf8');

    // Skip if already has memo
    if (content.includes('React.memo') || content.includes('= memo(')) {
        console.log(`✓ ${file} already memoized`);
        return;
    }

    // Add memo to imports
    const importMatch = content.match(/import .+ from ['"]react['"]/);
    if (importMatch) {
        const importLine = importMatch[0];
        if (importLine.includes('{')) {
            // Has named imports, add memo if not there
            if (!importLine.includes('memo')) {
                content = content.replace(importLine, importLine.replace('{', '{ memo,'));
            }
        }
    }

    // Find the component name
    const funcMatch = content.match(/export default function (\w+)/);
    if (!funcMatch) {
        console.log(`✗ ${file} - couldn't find export default function`);
        return;
    }

    const componentName = funcMatch[1];

    // Replace export with memoized version
    content = content.replace(
        `export default function ${componentName}`,
        `const ${componentName} = memo(function ${componentName}`
    );

    // Find the last closing brace of the component
    const lines = content.split('\n');
    let braceCount = 0;
    let componentStarted = false;
    let lastComponentLine = -1;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes(`const ${componentName} = memo`)) {
            componentStarted = true;
        }
        if (componentStarted) {
            braceCount += (line.match(/{/g) || []).length;
            braceCount -= (line.match(/}/g) || []).length;
            if (braceCount === 0 && line.includes('}')) {
                lastComponentLine = i;
                break;
            }
        }
    }

    if (lastComponentLine !== -1) {
        lines[lastComponentLine] = lines[lastComponentLine] + ');\n\nexport default ' + componentName + ';';
        content = lines.join('\n');
    }

    writeFileSync(fullPath, content);
    console.log(`✓ ${file} memoized`);
});

console.log('\nDone! All admin components are now memoized.');