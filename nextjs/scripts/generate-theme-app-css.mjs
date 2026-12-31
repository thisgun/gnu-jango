// 앱 화면(게시판 · 상품 · 마이페이지)의 CSS 가운데 body[data-g5-theme-source="default"] 로 잠긴 규칙을 다른 테마의
// 이름으로 옮겨 themes/<이름>/theme.app.generated.css 를 만든다. 색(*.tokens.css)은 옮기지 않는다. 테마가 정한다.
//   node scripts/generate-theme-app-css.mjs <theme> [--check]
// --check 는 쓰지 않고, 앱 CSS 가 바뀌었는데 다시 만들지 않았으면 실패한다.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import postcss from 'postcss';
import { DEFAULT_THEME_SOURCE, assertThemeSource, nextRoot, themeSourceDir } from './theme-pair.mjs';

const [theme, flag] = process.argv.slice(2);
if (!theme || theme === DEFAULT_THEME_SOURCE || (flag && flag !== '--check')) {
  console.error('Usage: node scripts/generate-theme-app-css.mjs <theme> [--check]');
  process.exit(1);
}

const gate = (name) => `[data-g5-theme-source="${name}"]`;
const appDir = join(nextRoot, 'src', 'app');
const outputPath = join(themeSourceDir(assertThemeSource(theme)), 'theme.app.generated.css');

/** 선택자 목록에서 기본 테마로 잠긴 것만 남긴다. 함께 적힌 열린 선택자는 어느 테마에나 이미 걸린다. */
function regate(container) {
  for (const node of [...container.nodes]) {
    if (node.type === 'rule') {
      const gated = node.selectors.filter((selector) => selector.includes(gate(DEFAULT_THEME_SOURCE)));
      if (gated.length === 0) node.remove();
      else node.selectors = gated.map((selector) => selector.replaceAll(gate(DEFAULT_THEME_SOURCE), gate(theme)));
    } else if (node.type === 'atrule' && node.nodes && !node.name.endsWith('keyframes')) {
      regate(node);
      if (node.nodes.length === 0) node.remove();
    } else {
      node.remove();
    }
  }
}

const parts = ['/* scripts/generate-theme-app-css.mjs 가 만든 파일. 손으로 고치지 않는다. */'];
for (const file of readdirSync(appDir).filter((name) => name.endsWith('.css') && !name.endsWith('.tokens.css')).sort()) {
  const root = postcss.parse(readFileSync(join(appDir, file), 'utf8').replaceAll('\r\n', '\n'));
  regate(root);
  root.walkComments((comment) => comment.remove());
  if (root.nodes.length > 0) parts.push(`/* ${file} */\n${root.toString().trim()}`);
}
const output = `${parts.join('\n\n')}\n`;
const name = relative(nextRoot, outputPath);

if (flag === '--check') {
  const current = existsSync(outputPath) ? readFileSync(outputPath, 'utf8').replaceAll('\r\n', '\n') : '';
  if (current !== output) {
    console.error(`[theme-app-css] ${name} is out of date. Run: node scripts/generate-theme-app-css.mjs ${theme}`);
    process.exit(1);
  }
  console.log(`[theme-app-css] ${name} is up to date.`);
} else {
  writeFileSync(outputPath, output, 'utf8');
  console.log(`[theme-app-css] Wrote ${name}.`);
}
