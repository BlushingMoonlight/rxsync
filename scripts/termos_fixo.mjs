// O endereço fixo dos Termos (/termos/, rxsync-sistema DEC-281): uma cópia da versão mais nova de termos/AAAA-MM-vN.html,
// indexável e com o canonical no próprio /termos/. As versões numeradas continuam no ar, com noindex, porque o contrato
// de cada clínica cita a versão que ela aceitou. Rode quando sair uma versão nova dos Termos:
//   node scripts/termos_fixo.mjs
// O verificar_site.mjs confere que o termos/index.html é igual ao que este script monta (e acusa se ficou para trás).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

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
  return h.replace(/^<!DOCTYPE html>\n/, `<!DOCTYPE html>\n<!-- Gerado por scripts/termos_fixo.mjs a partir de termos/${arq}: não edite à mão. -->\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(ARQUIVO, montarTermosFixo());
  console.log(`${ARQUIVO}: cópia de termos/${versaoMaisNova()}.`);
}
