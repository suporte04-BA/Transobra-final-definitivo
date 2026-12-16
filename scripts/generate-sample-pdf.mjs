/**
 * Gera um PDF de 3 páginas no formato dos comprovantes TransObra,
 * usado para validar o importador (entrega e devolução).
 * Saída: docs/comprovantes/comprovante-teste-CT-120.pdf
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'docs', 'comprovantes', 'comprovante-teste-CT-120.pdf');
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const pages = [
  {
    title: 'TRANSOBRA - SISTEMA DE GESTAO DE LOCACAO',
    sub: 'Comprovante de Entrega dos Bens Locados',
    lines: [
      'DADOS DO CONTRATO',
      'Numero',
      'Cliente',
      'CPF/CNPJ',
      'RG',
      'Atendente',
      'Telefone',
      'Periodo',
      'Valor Mensal',
      'Valor Total',
      '1235/26',
      'Locatario: TESTE',
      'CPF/CNPJ: 30.652.566/0001-69',
      'RG: 28272358',
      'Atendente: ROSILENE ANDRADE DE JESUS',
      'Telefone: (92) 99144-3678',
      'Periodo: 25/12/2026 a 30/12/2026',
      'Valor Mensal: R$ 30,00/mes',
      'Valor Total: R$ 30,00',
      'DADOS DA ENTREGA',
      'Cidade: MANAUS/AM',
      'Endereco: RUA EMILIO MOREIRA, 244 - BAIRRO - CEP 23456-786',
      'Local da Entrega: Lua',
      'Telefone Entrega: (92) 99144-3678',
      'Contato: Bruno Silva da Silva de Silva',
    ],
  },
  {
    title: 'TRANSOBRA - COMPROVANTE DE ENTREGA',
    sub: 'ITENS LOCADOS',
    lines: [
      'Contrato: 1235/26',
      'EQUIPAMENTOS',
      'macarico',
      'maarico',
      'DECLARO(AMOS) para os fins e efeito de direito que recebi(emos) os objetos abaixo discriminados:',
      'ITENS LOCADOS',
      'Qtde Descricao Patrimonio D.Loc D.Dev Valor',
      '1 maarico Patrim. 45 12/12/2026 10/01/2028 R$ 0,00',
      '1 macarico 12/12/2026 10/01/2028 R$ 30,00',
      'TOTAL R$ 30,00',
      'OBSERVACAO',
      'Observacao: e novo',
      'LOCADORA: ASSINATURA DIGITAL VERIFICADA',
      'LOCATARIO: 30.652.566/0001-69',
    ],
  },
  {
    title: 'TRANSOBRA - REGISTRO FOTOGRAFICO',
    sub: 'Contrato: 1235/26 | Data: 16/12/2026',
    lines: [
      'FOTOS DA ENTREGA',
      '16/12/2026 11:49:00 - Foto 1',
      '16/12/2026 11:49:12 - Foto 2',
      'FOTOS DA RETIRADA',
      '16/12/2026 11:49:24 - Foto 1',
      '16/12/2026 11:49:36 - Foto 2',
      'COMPROVANTE DE ENTREGA | Gerado em 16/12/2026',
      'TRANSOBRA - LOCACAO DE EQUIPAMENTOS | AV TARUMA, 1605 | TEL: (92) 99386-7171',
    ],
  },
];

const pdf = await PDFDocument.create();
const font = await pdf.embedFont(StandardFonts.Helvetica);
const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

for (const spec of pages) {
  const page = pdf.addPage([595, 842]); // A4
  page.drawRectangle({ x: 0, y: 0, width: 595, height: 842, color: rgb(1, 1, 1) });
  let y = 800;
  page.drawText(spec.title, { x: 40, y, size: 13, font: bold, color: rgb(0.1, 0.1, 0.1) });
  y -= 22;
  page.drawText(spec.sub, { x: 40, y, size: 11, font, color: rgb(0.3, 0.3, 0.3) });
  y -= 28;
  for (const line of spec.lines) {
    page.drawText(line, { x: 40, y, size: 10, font, color: rgb(0.15, 0.15, 0.15) });
    y -= 18;
    if (y < 50) break;
  }
}

const bytes = await pdf.save();
fs.writeFileSync(OUT, bytes);
console.log('PDF gerado:', OUT, bytes.length, 'bytes,', pages.length, 'paginas');
