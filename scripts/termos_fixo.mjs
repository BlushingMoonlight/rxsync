// O endereço fixo dos Termos (/termos/, rxsync-sistema DEC-281): uma cópia da versão mais nova de termos/AAAA-MM-vN.html,
// indexável e com o canonical no próprio /termos/. As versões numeradas continuam no ar, com noindex, porque o contrato
// de cada clínica cita a versão que ela aceitou. Rode quando sair uma versão nova dos Termos:
//   node scripts/termos_fixo.mjs
// O verificar_site.mjs confere que o termos/index.html é igual ao que este script monta (e acusa se ficou para trás).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { topoRodapeDocumento } from './guias_montar.mjs';

export const ARQUIVO = 'termos/index.html';
const URL_FIXA = 'https://rxsync.com.br/termos/';
const DESCRICAO = 'Os Termos de Uso da RXSync na versão vigente: o serviço, o teste grátis, os planos e a cobrança, os dados e as responsabilidades da clínica e da RXSync.';

export function versaoMaisNova() {
  const v = fs.readdirSync('termos').map(f => f.match(/^(\d{4}-\d{2})-v(\d+)\.html$/)).filter(Boolean)
    .sort((a, b) => +a[2] - +b[2]);
  return v.length ? v[v.length - 1][0] : null;
}

export function montarTermosFixo() {
  const arq = versaoMaisNova();
  let h = fs.readFileSync('termos/' + arq, 'utf8');
  const troca = (de, para, oque) => {
    if (!de.test(h)) throw new Error(`termos/${arq}: não achei ${oque}`);
    h = h.replace(de, para);
  };
  troca(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${URL_FIXA}">`, 'o og:url');
  troca(/<meta name="robots" content="noindex, follow">/,
    `<meta name="robots" content="index, follow">\n<meta name="description" content="${DESCRICAO}">\n<link rel="canonical" href="${URL_FIXA}">`,
    'o robots noindex');
  // O topo e o rodapé do site (rxsync-sistema DEC-497) só aqui: as versões numeradas, que o contrato cita, não mudam.
  const { topo, rodape } = topoRodapeDocumento();
  const versao = (h.match(/<header class="bg-primary-900[\s\S]*?>(Versão [^<]*)<[\s\S]*?<\/header>/) || [])[1];
  troca(/  <header class="bg-primary-900[\s\S]*?<\/header>\n/, () => `${topo}\n  <p class="doc-versao">${versao}</p>\n`, 'o cabeçalho');
  troca(/<main class="/, '<main id="conteudo" class="', 'o main');
  troca(/  <\/main>\n<\/body>/, () => `  </main>\n${rodape}\n</body>`, 'o fim do main');
  troca(/<link rel="stylesheet" href="\/assets\/ancora\/site\.css">/, '<link rel="stylesheet" href="/assets/ancora/site.css">\n<link rel="stylesheet" href="/assets/ancora/institucional.css">', 'o site.css');
  return h.replace(/^<!DOCTYPE html>\n/, `<!DOCTYPE html>\n<!-- Gerado por scripts/termos_fixo.mjs a partir de termos/${arq}: não edite à mão. -->\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(ARQUIVO, montarTermosFixo());
  console.log(`${ARQUIVO}: cópia de termos/${versaoMaisNova()}.`);
}
