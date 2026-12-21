/** The amber "Shown after the NDA is approved" box: item names and what each covers. */
export const NDA_LOCKED_ITEMS: ReadonlyArray<{
  en: string;
  th: string;
  tipEn: string;
  tipTh: string;
}> = [
  {
    en: "Company identity",
    th: "ข้อมูลระบุตัวตนบริษัท",
    tipEn: "Registered company name, trading name and logo.",
    tipTh: "ชื่อบริษัทที่จดทะเบียน ชื่อทางการค้า และโลโก้",
  },
  {
    en: "Direct contact information",
    th: "ข้อมูลติดต่อโดยตรง",
    tipEn: "Official website, email address and telephone number.",
    tipTh: "เว็บไซต์ทางการ อีเมล และหมายเลขโทรศัพท์",
  },
  {
    en: "Key decision-makers",
    th: "ผู้มีอำนาจตัดสินใจหลัก",
    tipEn:
      "Names and positions of individuals responsible for investment and acquisition decisions.",
    tipTh: "ชื่อและตำแหน่งของผู้รับผิดชอบการตัดสินใจลงทุนและการเข้าซื้อกิจการ",
  },
  {
    en: "Investment capacity",
    th: "ศักยภาพการลงทุน",
    tipEn: "Exact assets under management (AUM) and typical investment size per transaction.",
    tipTh: "มูลค่าสินทรัพย์ภายใต้การบริหาร (AUM) ที่แน่นอน และขนาดเงินลงทุนโดยทั่วไปต่อธุรกรรม",
  },
  {
    en: "Investment portfolio",
    th: "พอร์ตการลงทุน",
    tipEn: "Existing investments, portfolio companies and previous acquisitions.",
    tipTh: "การลงทุนที่มีอยู่ บริษัทในพอร์ต และการเข้าซื้อกิจการที่ผ่านมา",
  },
];
