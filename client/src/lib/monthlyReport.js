const pdfMoney = value => `PHP ${Number(value || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const orderValue = order => Number(order.total || 0);
const addonValue = order => (order.items || []).filter(item => item.item_type === 'addon')
  .reduce((sum, item) => sum + Number(item.unit_price || 0) * Number(item.quantity || 0), 0);

export async function buildMonthlyOrdersPdf(month, orders) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Choose a month before downloading the report.');
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const reportMonth = new Date(`${month}-01T12:00:00+08:00`).toLocaleDateString('en-PH', { month: 'long', year: 'numeric', timeZone: 'Asia/Manila' });
  const activeOrders = orders.filter(order => order.status !== 'cancelled');
  const cancelledOrders = orders.filter(order => order.status === 'cancelled');
  const activeOrderValue = activeOrders.reduce((sum, order) => sum + orderValue(order), 0);
  const cancelledValue = cancelledOrders.reduce((sum, order) => sum + orderValue(order), 0);

  const driveMap = new Map();
  const addonMap = new Map();
  const paymentMap = new Map();
  const statusMap = new Map();
  for (const order of orders) {
    const status = order.status || 'pending';
    statusMap.set(status, (statusMap.get(status) || 0) + 1);
    const payment = order.payment_method || 'Unspecified';
    const paymentEntry = paymentMap.get(payment) || { count: 0, value: 0 };
    paymentEntry.count += 1;
    paymentEntry.value += orderValue(order);
    paymentMap.set(payment, paymentEntry);
    if (status === 'cancelled') continue;

    const driveLabel = order.drive_label || 'Unspecified drive';
    const driveEntry = driveMap.get(driveLabel) || { count: 0, value: 0 };
    driveEntry.count += 1;
    driveEntry.value += Math.max(0, orderValue(order) - addonValue(order));
    driveMap.set(driveLabel, driveEntry);
    for (const item of (order.items || []).filter(line => line.item_type === 'addon')) {
      const entry = addonMap.get(item.item_name) || { quantity: 0, value: 0 };
      entry.quantity += Number(item.quantity || 0);
      entry.value += Number(item.unit_price || 0) * Number(item.quantity || 0);
      addonMap.set(item.item_name, entry);
    }
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.text('ACE GAMER SHOP | MONTHLY ORDERS & INVENTORY', 14, 16);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.text(reportMonth, 14, 23);
  pdf.setFontSize(8);
  pdf.setTextColor(100);
  pdf.text(`Generated ${new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' })} | Philippine time`, 14, 29);
  pdf.setTextColor(20);

  const summary = [
    `Orders received: ${orders.length}`,
    `Not cancelled: ${activeOrders.length}`,
    `Cancelled: ${cancelledOrders.length} (${pdfMoney(cancelledValue)})`,
    `Not-cancelled order value: ${pdfMoney(activeOrderValue)}`,
  ];
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text(summary.join('     |     '), 14, 37, { maxWidth: pageWidth - 28 });

  let y = 43;
  autoTable(pdf, {
    startY: y,
    head: [['Drive variant', 'Units ordered', 'Drive value']],
    body: [...driveMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, item]) => [label, String(item.count), pdfMoney(item.value)]),
    foot: [['Total drives', String([...driveMap.values()].reduce((sum, item) => sum + item.count, 0)), pdfMoney([...driveMap.values()].reduce((sum, item) => sum + item.value, 0))]],
    theme: 'grid', styles: { fontSize: 8, cellPadding: 2.2 }, headStyles: { fillColor: [28, 43, 57] }, footStyles: { fillColor: [230, 235, 240], textColor: [25, 34, 44], fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });
  y = pdf.lastAutoTable.finalY + 5;
  autoTable(pdf, {
    startY: y,
    head: [['Add-on / inventory item', 'Quantity', 'Item value']],
    body: [...addonMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, item]) => [name, String(item.quantity), pdfMoney(item.value)]),
    foot: [['Total add-ons', String([...addonMap.values()].reduce((sum, item) => sum + item.quantity, 0)), pdfMoney([...addonMap.values()].reduce((sum, item) => sum + item.value, 0))]],
    theme: 'grid', styles: { fontSize: 8, cellPadding: 2.2 }, headStyles: { fillColor: [28, 43, 57] }, footStyles: { fillColor: [230, 235, 240], textColor: [25, 34, 44], fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });
  y = pdf.lastAutoTable.finalY + 5;
  autoTable(pdf, {
    startY: y,
    head: [['Payment preference', 'Orders', 'Order value']],
    body: [...paymentMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([method, item]) => [method, String(item.count), pdfMoney(item.value)]),
    theme: 'grid', styles: { fontSize: 8, cellPadding: 2 }, headStyles: { fillColor: [28, 43, 57] }, margin: { left: 14, right: 14 },
  });
  y = pdf.lastAutoTable.finalY + 5;
  autoTable(pdf, {
    startY: y,
    head: [['Order status', 'Orders', 'Order value']],
    body: [...statusMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([status, count]) => [status.toUpperCase(), String(count), pdfMoney(orders.filter(order => (order.status || 'pending') === status).reduce((sum, order) => sum + orderValue(order), 0))]),
    theme: 'grid', styles: { fontSize: 8, cellPadding: 2 }, headStyles: { fillColor: [28, 43, 57] }, margin: { left: 14, right: 14 },
  });

  pdf.addPage('a4', 'landscape');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text(`ORDER DETAILS | ${reportMonth}`, 14, 16);
  const rows = [...orders].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map(order => {
    const games = (order.items || []).filter(item => item.item_type === 'game');
    const addons = (order.items || []).filter(item => item.item_type === 'addon');
    const itemText = addons.length ? addons.map(item => `${item.item_name} x${item.quantity}`).join(', ') : 'None';
    const date = new Date(order.created_at).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila' });
    const customer = [order.customer_name, order.contact_number].filter(Boolean).join('\n') || '—';
    const delivery = [order.address, order.barangay, order.landmark].filter(Boolean).join(', ') || '—';
    return [date, order.code, customer, delivery, order.drive_label || '—', `${games.length} games / ${games.reduce((sum, item) => sum + Number(item.size_gb || 0), 0).toFixed(1)} GB`, itemText, (order.status || 'pending').toUpperCase(), order.payment_method || '—', pdfMoney(order.total)];
  });
  autoTable(pdf, {
    startY: 22,
    head: [['Date', 'Order code', 'Customer / contact', 'Delivery address', 'Drive', 'Games', 'Add-ons', 'Status', 'Payment', 'Total']],
    body: rows.length ? rows : [['—', 'No orders', '—', '—', '—', '—', '—', '—', '—', 'PHP 0.00']],
    theme: 'grid', styles: { fontSize: 6.5, cellPadding: 1.5, overflow: 'linebreak' }, headStyles: { fillColor: [28, 43, 57] },
    columnStyles: { 2: { cellWidth: 31 }, 3: { cellWidth: 43 }, 6: { cellWidth: 32 }, 9: { halign: 'right' } }, margin: { left: 9, right: 9 },
  });

  const pages = pdf.internal.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(100);
    pdf.text('Order value is not proof of payment. Cancelled orders are excluded from drive and add-on totals. Shipping charges are not included.', 10, pdf.internal.pageSize.getHeight() - 6);
    pdf.text(`Page ${page} of ${pages}`, pageWidth - 10, pdf.internal.pageSize.getHeight() - 6, { align: 'right' });
  }
  return pdf;
}

export async function createMonthlyOrdersPdf(month, orders) {
  const pdf = await buildMonthlyOrdersPdf(month, orders);
  pdf.save(`ace-gamer-orders-${month}.pdf`);
}
