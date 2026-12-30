import { jsPDF } from 'jspdf';
import type { Recipe, ShoppingItem } from '../types';

export function exportRecipePdf(recipe: Recipe) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed = 24) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 52) {
      doc.addPage();
      y = 52;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(45, 106, 79);
  doc.text('SmartChef AI  ·  Discover. Cook. Eat Healthy.', margin, y);
  y += 24;

  doc.setFontSize(20);
  doc.setTextColor(28, 36, 30);
  const titleLines = doc.splitTextToSize(recipe.title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 24 + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(79, 90, 81);
  doc.text(
    `${recipe.cuisine}  ·  ${recipe.diet_type}  ·  ${recipe.difficulty}  ·  Prep ${recipe.prep_time_min}m / Cook ${recipe.cook_time_min}m  ·  ${recipe.servings} servings`,
    margin,
    y
  );
  y += 20;

  if (recipe.description) {
    const descLines = doc.splitTextToSize(recipe.description, maxWidth);
    doc.text(descLines, margin, y);
    y += descLines.length * 14 + 12;
  }

  doc.setDrawColor(227, 223, 211);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(200, 81, 22);
  doc.text(
    `Estimated Nutrition per Serving: ${recipe.calories} kcal  |  Protein ${recipe.protein_g}g  |  Carbs ${recipe.carbs_g}g  |  Fat ${recipe.fat_g}g  |  Fiber ${recipe.fiber_g}g`,
    margin,
    y
  );
  y += 22;

  doc.setTextColor(28, 36, 30);
  doc.setFontSize(13);
  doc.text('Ingredients', margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  for (const ing of recipe.ingredients) {
    const lines = doc.splitTextToSize(`• ${ing}`, maxWidth - 8);
    ensureSpace(lines.length * 14 + 6);
    doc.text(lines, margin + 6, y);
    y += lines.length * 14 + 4;
  }

  y += 12;
  ensureSpace(32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Preparation Steps', margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  recipe.steps.forEach((step, idx) => {
    const lines = doc.splitTextToSize(`${idx + 1}. ${step}`, maxWidth - 8);
    ensureSpace(lines.length * 14 + 8);
    doc.text(lines, margin + 4, y);
    y += lines.length * 14 + 6;
  });

  if (recipe.health_benefits) {
    y += 10;
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Health Benefits', margin, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(recipe.health_benefits, maxWidth);
    doc.text(lines, margin, y);
    y += lines.length * 13 + 10;
  }

  if (recipe.cooking_tips) {
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Cooking Tips', margin, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(recipe.cooking_tips, maxWidth);
    doc.text(lines, margin, y);
    y += lines.length * 13 + 12;
  }

  ensureSpace(24);
  doc.setFontSize(8.5);
  doc.setTextColor(107, 117, 109);
  doc.text(
    'Note: Nutrition values are AI-generated estimates for informational planning only and are not medical advice.',
    margin,
    y
  );

  const safeFile = recipe.title.replace(/[^a-z0-9]+/gi, '_').slice(0, 48) || 'recipe';
  doc.save(`${safeFile}_SmartChef.pdf`);
}

export function exportShoppingListPdf(title: string, items: ShoppingItem[]) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  let y = 56;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(45, 106, 79);
  doc.text('SmartChef AI  ·  Shopping List', margin, y);
  y += 22;

  doc.setFontSize(18);
  doc.setTextColor(28, 36, 30);
  doc.text(title || 'Meal Plan Shopping List', margin, y);
  y += 26;

  const grouped: Record<string, ShoppingItem[]> = {};
  for (const item of items) {
    const key = item.category || 'General';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(item);
  }

  doc.setFontSize(11);
  for (const [category, list] of Object.entries(grouped)) {
    if (y > 760) {
      doc.addPage();
      y = 52;
    }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(200, 81, 22);
    doc.text(category, margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(28, 36, 30);
    for (const entry of list) {
      if (y > 780) {
        doc.addPage();
        y = 52;
      }
      const prefix = entry.checked ? '[x]' : '[ ]';
      doc.text(`${prefix} ${entry.item} — ${entry.quantity}`, margin + 8, y);
      y += 15;
    }
    y += 10;
  }

  doc.save('SmartChef_Shopping_List.pdf');
}
