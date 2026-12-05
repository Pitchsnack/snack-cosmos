// Register page copies shaped like the live profile page (card titles, col pairs, statement tables).
export const ID = `<div class="info-r">ชื่อนิติบุคคล : บริษัท คาร่าเบเกอรี่ จำกัด เลขทะเบียนนิติบุคคล : 0745554005091</div>`;

export function infoCard(o: { capital?: string; address?: string; directors?: string[] | "none"; years?: string } = {}) {
  const pair = (l: string, v: string) => `<div class="col-4 prompt">${l} :</div><div class="col-8">${v}</div>`;
  const dirs = o.directors === "none" ? `<p>ไม่พบข้อมูล</p>` : (o.directors ?? []).map((d, i) => `<li>${i + 1}. ${d}</li>`).join("");
  return `${ID}
<h5 class="card-title">ข้อมูลนิติบุคคล</h5><div class="card-infos">
${pair("ประเภทนิติบุคคล", "บริษัทจำกัด")}${pair("สถานะนิติบุคคล", "ยังดำเนินกิจการอยู่")}
${o.capital !== undefined ? pair("ทุนจดทะเบียน", o.capital) : ""}
${o.address !== undefined ? pair("ที่ตั้งสำนักงานแห่งใหญ่", o.address) : ""}
${o.years !== undefined ? pair("ปีที่ส่งงบการเงิน", o.years) : ""}
</div>
<h5 class="card-title">รายชื่อกรรมการ</h5><ul>${dirs}</ul>
<h5 class="card-title">กรรมการลงชื่อผูกพัน</h5><div>นางสาวคาร่า เบเกอร์ ลงลายมือชื่อ</div>`;
}

export const COMPLETE_INFO = infoCard({
  capital: "1,000,000.00 บาท",
  address: "1 ถนนทดสอบ ตำบลทดสอบ อำเภอเมือง สมุทรสาคร 74000",
  directors: ["นางสาวคาร่า เบเกอร์"],
  years: "2564 2565 2566 2567 2568",
}) + `<span class="tab1fiscal">2568</span>`;

const yrs = `<th>หน่วย : บาท</th><th>2567</th><th>%</th><th>2568</th><th>%</th>`;
export const POSITION_TABLE = `<table><tr>${yrs}</tr><tr><td>สินทรัพย์รวม</td><td>5,000,000.00</td><td>-</td><td>6,000,000.00</td><td>20</td></tr><tr><td>ส่วนของผู้ถือหุ้น</td><td>2,000,000.00</td><td>-</td><td>2,500,000.00</td><td>25</td></tr></table>`;
export const INCOME_TABLE = `<table><tr>${yrs}</tr><tr><td>รายได้รวม</td><td>9,000,000.00</td><td>-</td><td>9,500,000.00</td><td>5</td></tr><tr><td>กำไร(ขาดทุน) สุทธิ</td><td>400,000.00</td><td>-</td><td>450,000.00</td><td>12</td></tr></table>`;
export const RATIO_TABLE = `<table><tr><th>ลำดับ</th><th>อัตราส่วนทางการเงิน</th><th>2567</th><th>2568</th></tr><tr><td>1</td><td>ROA</td><td>8.00</td><td>7.50</td></tr></table>`;
