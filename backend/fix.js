const fs = require('fs');

['adminRoutes.ts', 'authRoutes.ts', 'roomRoutes.ts', 'userRoutes.ts'].forEach(f => {
  let p = 'routes/' + f;
  let c = fs.readFileSync(p, 'utf8');
  // Recover from 'import * as  from ;'
  let controllerName = f.replace('Routes', 'Controller').replace('.ts', '');
  c = c.replace(/import \* as  from ;/g, `import * as ${controllerName} from '../controllers/${controllerName}';`);
  fs.writeFileSync(p, c);
});
