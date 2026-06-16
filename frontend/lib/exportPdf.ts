/**
 * exportPdf.ts
 * ------------
 * Bir DOM elementini (kurumsal beyaz rapor şablonu) html2canvas ile
 * görüntüye çevirip jsPDF ile çok sayfalı A4 PDF olarak indirir.
 *
 * Neden görüntü tabanlı? jsPDF'in dahili fontları Türkçe karakterleri
 * (İ, ş, ğ, ı) düzgün gömmez. html2canvas tarayıcı fontlarını kullandığı
 * için Türkçe karakter sorunu yaşanmaz.
 *
 * jspdf/html2canvas yalnızca tarayıcıda çalıştığından dinamik import edilir.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filename: string
): Promise<void> {
  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import("jspdf"),
    import("html2canvas"),
  ]);

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
  });

  // Beyaz zeminli rapor için JPEG yeterli ve PNG'ye göre ~10x küçük dosya verir.
  const imgData = canvas.toDataURL("image/jpeg", 0.92);
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 210
  const pageHeight = pdf.internal.pageSize.getHeight(); // 297
  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
  heightLeft -= pageHeight;

  while (heightLeft > 0) {
    position -= pageHeight;
    pdf.addPage();
    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  pdf.save(filename);
}
