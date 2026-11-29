/* Generated from the Sector brief references (kinds, illustrations, examples). Thai drafts for examples/Who await review. */
export type KindData = { key: string; label: string; th: string; sector?: string; art: string; examples: [string, string][] };
export const KIND_DATA: Record<string, { kinds: KindData[]; who: [string, string][] }> = {
 "manufacturing": {
  "kinds": [
   {
    "key": "vehicles",
    "label": "Car parts and vehicles",
    "th": "ชิ้นส่วนรถยนต์และยานยนต์",
    "sector": "Automotive",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M12 40h40v-6l-6-3-6-8H24l-6 8-6 3z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M25 26h14l4 5H21z\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2\"/><circle cx=\"21\" cy=\"41\" r=\"5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.6\"/><circle cx=\"43\" cy=\"41\" r=\"5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.6\"/></svg>",
    "examples": [
     [
      "Auto parts",
      "อะไหล่รถยนต์"
     ],
     [
      "Brake systems",
      "ระบบเบรก"
     ],
     [
      "Car seats",
      "เบาะรถยนต์"
     ],
     [
      "Wire harnesses",
      "ชุดสายไฟ"
     ],
     [
      "Rubber parts",
      "ชิ้นส่วนยาง"
     ],
     [
      "Motorcycle parts",
      "อะไหล่มอเตอร์ไซค์"
     ]
    ]
   },
   {
    "key": "machinery",
    "label": "Machinery and industrial materials",
    "th": "เครื่องจักรและวัสดุอุตสาหกรรม",
    "sector": "Industrial Materials & Machinery",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"27\" cy=\"33\" r=\"11\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><circle cx=\"27\" cy=\"33\" r=\"4\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><g stroke=\"#1E3A5F\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M27 17v4\"/><path d=\"M27 45v4\"/><path d=\"M11 33h4\"/><path d=\"M39 33h4\"/><path d=\"m15.7 21.7 2.8 2.8\"/><path d=\"m35.5 41.5 2.8 2.8\"/><path d=\"m15.7 44.3 2.8-2.8\"/><path d=\"m35.5 24.5 2.8-2.8\"/></g><circle cx=\"45\" cy=\"22\" r=\"6\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><circle cx=\"45\" cy=\"22\" r=\"2\" fill=\"#fff\"/></svg>",
    "examples": [
     [
      "Industrial machinery",
      "เครื่องจักรอุตสาหกรรม"
     ],
     [
      "Conveyor systems",
      "ระบบสายพานลำเลียง"
     ],
     [
      "Pumps & valves",
      "ปั๊มและวาล์ว"
     ],
     [
      "Spare parts",
      "อะไหล่"
     ],
     [
      "Moulds & dies",
      "แม่พิมพ์อุตสาหกรรม"
     ],
     [
      "Industrial tools",
      "เครื่องมืออุตสาหกรรม"
     ]
    ]
   },
   {
    "key": "chemicals",
    "label": "Plastics and chemicals",
    "th": "พลาสติกและเคมีภัณฑ์",
    "sector": "Industrial Materials & Machinery",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M27 16h10M29 16v12L19 46a3 3 0 0 0 2.6 4.5h20.8A3 3 0 0 0 45 46L35 28V16\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M23.5 40h17l3.6 6.4a2 2 0 0 1-1.8 3H21.7a2 2 0 0 1-1.8-3z\" fill=\"#93C5FD\"/><circle cx=\"30\" cy=\"44\" r=\"1.8\" fill=\"#fff\"/><circle cx=\"36\" cy=\"42\" r=\"1.3\" fill=\"#fff\"/></svg>",
    "examples": [
     [
      "Plastic injection",
      "ฉีดพลาสติก"
     ],
     [
      "Plastic film",
      "ฟิล์มพลาสติก"
     ],
     [
      "Industrial chemicals",
      "เคมีภัณฑ์อุตสาหกรรม"
     ],
     [
      "Paints & coatings",
      "สีและสารเคลือบ"
     ],
     [
      "Adhesives",
      "กาวและสารยึดติด"
     ],
     [
      "Resins",
      "เรซิน"
     ]
    ]
   },
   {
    "key": "metal",
    "label": "Steel and metal products",
    "th": "เหล็กและผลิตภัณฑ์โลหะ",
    "sector": "Industrial Materials & Machinery",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M16 20h32v6H36v12h12v6H16v-6h12V26H16z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M20 23h8M36 41h8\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Steel structures",
      "โครงสร้างเหล็ก"
     ],
     [
      "Sheet metal",
      "โลหะแผ่น"
     ],
     [
      "Metal fabrication",
      "งานแปรรูปโลหะ"
     ],
     [
      "Aluminium profiles",
      "อลูมิเนียมโปรไฟล์"
     ],
     [
      "Wire & cable",
      "สายไฟและสายเคเบิล"
     ],
     [
      "Castings",
      "ชิ้นงานหล่อ"
     ]
    ]
   },
   {
    "key": "packaging",
    "label": "Packaging",
    "th": "บรรจุภัณฑ์",
    "sector": "Packaging",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M32 15 49 23v19l-17 8-17-8V23z\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"m15 23 17 8 17-8M32 31v19\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"m23.5 19 17 8v6\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.4\"/></svg>",
    "examples": [
     [
      "Flexible packaging",
      "บรรจุภัณฑ์ชนิดอ่อน"
     ],
     [
      "Shrink film",
      "ฟิล์มหด"
     ],
     [
      "Labels",
      "ฉลากสินค้า"
     ],
     [
      "Corrugated boxes",
      "กล่องกระดาษลูกฟูก"
     ],
     [
      "Plastic containers",
      "ภาชนะพลาสติก"
     ],
     [
      "Paper bags",
      "ถุงกระดาษ"
     ]
    ]
   },
   {
    "key": "paper",
    "label": "Paper and printing",
    "th": "กระดาษและการพิมพ์",
    "sector": "Packaging",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><rect x=\"20\" y=\"14\" width=\"24\" height=\"12\" rx=\"1.5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"13\" y=\"25\" width=\"38\" height=\"16\" rx=\"4\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"20\" y=\"35\" width=\"24\" height=\"15\" rx=\"1.5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><path d=\"M24 41h16M24 45h11\" stroke=\"#1E3A5F\" stroke-width=\"2\" stroke-linecap=\"round\"/><circle cx=\"45\" cy=\"31\" r=\"1.8\" fill=\"#F6A823\"/></svg>",
    "examples": [
     [
      "Commercial printing",
      "งานพิมพ์เชิงพาณิชย์"
     ],
     [
      "Paper products",
      "ผลิตภัณฑ์กระดาษ"
     ],
     [
      "Labels & stickers",
      "ฉลากและสติกเกอร์"
     ],
     [
      "Books & catalogues",
      "หนังสือและแค็ตตาล็อก"
     ],
     [
      "Tissue paper",
      "กระดาษทิชชู"
     ],
     [
      "Packaging print",
      "พิมพ์บรรจุภัณฑ์"
     ]
    ]
   },
   {
    "key": "textiles",
    "label": "Clothing and textiles",
    "th": "เสื้อผ้าและสิ่งทอ",
    "sector": "Fashion",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M24 15 13 21l4 9 5-2v21h20V28l5 2 4-9-11-6c-1 3-4 5-8 5s-7-2-8-5z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M27 34h10\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Garments",
      "เสื้อผ้า"
     ],
     [
      "Uniforms",
      "ชุดยูนิฟอร์ม"
     ],
     [
      "Fabrics",
      "ผ้า"
     ],
     [
      "Sportswear",
      "ชุดกีฬา"
     ],
     [
      "Yarn",
      "เส้นด้าย"
     ],
     [
      "Home textiles",
      "สิ่งทอในบ้าน"
     ]
    ]
   },
   {
    "key": "home_goods",
    "label": "Furniture and home goods",
    "th": "เฟอร์นิเจอร์และของใช้ในบ้าน",
    "sector": "Home & Office Products",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M18 30v-6a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v6\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><path d=\"M14 34a4 4 0 0 1 8 0v2h20v-2a4 4 0 0 1 8 0v8a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M18 44v5M46 44v5\" stroke=\"#1E3A5F\" stroke-width=\"2.6\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Wooden furniture",
      "เฟอร์นิเจอร์ไม้"
     ],
     [
      "Office furniture",
      "เฟอร์นิเจอร์สำนักงาน"
     ],
     [
      "Kitchenware",
      "เครื่องครัว"
     ],
     [
      "Home décor",
      "ของตกแต่งบ้าน"
     ],
     [
      "Mattresses",
      "ที่นอน"
     ],
     [
      "Ceramics",
      "เซรามิก"
     ]
    ]
   },
   {
    "key": "cosmetics",
    "label": "Cosmetics and medicines",
    "th": "เครื่องสำอางและยา",
    "sector": "Personal Products & Pharmaceuticals",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><rect x=\"17\" y=\"24\" width=\"15\" height=\"25\" rx=\"4\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"20\" y=\"16\" width=\"9\" height=\"8\" rx=\"1.5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"34\" y=\"30\" width=\"16\" height=\"9\" rx=\"4.5\" transform=\"rotate(-35 42 34.5)\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><path d=\"m40 31.5 4.6 6.6\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><path d=\"M21 35h7\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Skincare",
      "ผลิตภัณฑ์ดูแลผิว"
     ],
     [
      "Cosmetics OEM",
      "รับผลิตเครื่องสำอาง OEM"
     ],
     [
      "Herbal products",
      "ผลิตภัณฑ์สมุนไพร"
     ],
     [
      "Supplements",
      "อาหารเสริม"
     ],
     [
      "Generic medicines",
      "ยาสามัญ"
     ],
     [
      "Personal care",
      "ผลิตภัณฑ์ดูแลร่างกาย"
     ]
    ]
   },
   {
    "key": "electronics",
    "label": "Electronics",
    "th": "อิเล็กทรอนิกส์",
    "sector": "Electronic Components",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><rect x=\"20\" y=\"20\" width=\"24\" height=\"24\" rx=\"3\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"26\" y=\"26\" width=\"12\" height=\"12\" rx=\"1.5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2\"/><g stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linecap=\"round\"><path d=\"M26 14v6M32 14v6M38 14v6M26 44v6M32 44v6M38 44v6M14 26h6M14 32h6M14 38h6M44 26h6M44 32h6M44 38h6\"/></g></svg>",
    "examples": [
     [
      "PCB assembly",
      "ประกอบแผงวงจร PCB"
     ],
     [
      "Electronic components",
      "ชิ้นส่วนอิเล็กทรอนิกส์"
     ],
     [
      "Sensors",
      "เซนเซอร์"
     ],
     [
      "Cables & connectors",
      "สายเคเบิลและขั้วต่อ"
     ],
     [
      "Home appliances",
      "เครื่องใช้ไฟฟ้าในบ้าน"
     ],
     [
      "LED lighting",
      "ไฟ LED"
     ]
    ]
   },
   {
    "key": "food",
    "label": "Food & beverage",
    "th": "อาหารและเครื่องดื่ม",
    "sector": "Food & Beverage",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M20 22h12l-1.5 27a2 2 0 0 1-2 1.9h-5a2 2 0 0 1-2-1.9z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M26 22v-6h6\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><rect x=\"35\" y=\"30\" width=\"12\" height=\"20\" rx=\"3\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><path d=\"M38 30v-2h6v2\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><path d=\"M23 32h6\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Snacks",
      "ขนมขบเคี้ยว"
     ],
     [
      "Beverages",
      "เครื่องดื่ม"
     ],
     [
      "Frozen food",
      "อาหารแช่แข็ง"
     ],
     [
      "Sauces",
      "ซอสปรุงรส"
     ],
     [
      "Dairy",
      "ธุรกิจนม"
     ],
     [
      "Bakery products",
      "ผลิตภัณฑ์เบเกอรี่"
     ]
    ]
   }
  ],
  "who": [
   [
    "Consumer goods brands",
    "แบรนด์สินค้าอุปโภคบริโภค"
   ],
   [
    "Retailers",
    "ร้านค้าปลีก"
   ],
   [
    "Industrial buyers",
    "ผู้ซื้อภาคอุตสาหกรรม"
   ],
   [
    "Exporters",
    "ผู้ส่งออก"
   ]
  ]
 },
 "construction": {
  "kinds": [
   {
    "key": "contracting",
    "label": "Building and contracting",
    "th": "รับเหมาก่อสร้าง",
    "sector": "Construction Services",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M16 50V22h20v28\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M20 28h4M28 28h4M20 35h4M28 35h4M20 42h4M28 42h4\" stroke=\"#fff\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><path d=\"M40 50V14M40 16h12M52 16v8\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><rect x=\"49\" y=\"24\" width=\"6\" height=\"5\" rx=\"1\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2\"/><path d=\"M12 50h44\" stroke=\"#1E3A5F\" stroke-width=\"2.6\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "General contractor",
      "ผู้รับเหมาทั่วไป"
     ],
     [
      "Civil works",
      "งานโยธา"
     ],
     [
      "Interior fit-out",
      "งานตกแต่งภายใน"
     ],
     [
      "Design & build",
      "ออกแบบและก่อสร้าง"
     ],
     [
      "Renovation",
      "รับเหมารีโนเวท"
     ],
     [
      "MEP works",
      "งานระบบ MEP"
     ]
    ]
   },
   {
    "key": "materials",
    "label": "Building materials",
    "th": "วัสดุก่อสร้าง",
    "sector": "Construction Services",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><g stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"><rect x=\"14\" y=\"38\" width=\"16\" height=\"10\" rx=\"1.5\" fill=\"#F6A823\"/><rect x=\"32\" y=\"38\" width=\"16\" height=\"10\" rx=\"1.5\" fill=\"#F6A823\"/><rect x=\"23\" y=\"27\" width=\"16\" height=\"10\" rx=\"1.5\" fill=\"#F6A823\"/></g><path d=\"M44 30l6-12 4 2-6 12z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M44 30l-2 4\" stroke=\"#1E3A5F\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Ready-mix concrete",
      "คอนกรีตผสมเสร็จ"
     ],
     [
      "Bricks & blocks",
      "อิฐและบล็อก"
     ],
     [
      "Roofing",
      "งานหลังคา"
     ],
     [
      "Tiles",
      "กระเบื้อง"
     ],
     [
      "Steel bars",
      "เหล็กเส้น"
     ],
     [
      "Precast concrete",
      "คอนกรีตสำเร็จรูป"
     ]
    ]
   }
  ],
  "who": [
   [
    "Property developers",
    "ผู้พัฒนาอสังหาริมทรัพย์"
   ],
   [
    "Government projects",
    "โครงการภาครัฐ"
   ],
   [
    "Factories",
    "โรงงาน"
   ],
   [
    "Homeowners",
    "เจ้าของบ้าน"
   ]
  ]
 },
 "retail": {
  "kinds": [
   {
    "key": "food_beverage",
    "label": "Food & Beverage",
    "th": "อาหารและเครื่องดื่ม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M20 22h12l-1.5 27a2 2 0 0 1-2 1.9h-5a2 2 0 0 1-2-1.9z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M26 22v-6h6\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><rect x=\"35\" y=\"30\" width=\"12\" height=\"20\" rx=\"3\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><path d=\"M38 30v-2h6v2\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><path d=\"M23 32h6\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Grocery",
      "ของชำ"
     ],
     [
      "Convenience store",
      "ร้านสะดวกซื้อ"
     ],
     [
      "Fresh market",
      "ตลาดสด"
     ],
     [
      "Organic food",
      "อาหารออร์แกนิก"
     ],
     [
      "Wine & spirits",
      "ไวน์และสุรา"
     ],
     [
      "Imported foods",
      "อาหารนำเข้า"
     ]
    ]
   },
   {
    "key": "fashion_and_accessories",
    "label": "Fashion and accessories",
    "th": "แฟชั่นและเครื่องประดับ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M24 15 13 21l4 9 5-2v21h20V28l5 2 4-9-11-6c-1 3-4 5-8 5s-7-2-8-5z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M27 34h10\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Clothing",
      "เสื้อผ้า"
     ],
     [
      "Shoes",
      "รองเท้า"
     ],
     [
      "Bags",
      "กระเป๋า"
     ],
     [
      "Jewellery",
      "เครื่องประดับ"
     ],
     [
      "Watches",
      "นาฬิกาข้อมือ"
     ],
     [
      "Eyewear",
      "แว่นตา"
     ]
    ]
   },
   {
    "key": "electronics_and_computers",
    "label": "Electronics and computers",
    "th": "อิเล็กทรอนิกส์และคอมพิวเตอร์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"18\" height=\"12\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M2 20h20\"/></g></svg>",
    "examples": [
     [
      "Mobile phones",
      "โทรศัพท์มือถือ"
     ],
     [
      "Computers",
      "คอมพิวเตอร์"
     ],
     [
      "Home appliances",
      "เครื่องใช้ไฟฟ้าในบ้าน"
     ],
     [
      "Cameras",
      "กล้องถ่ายรูป"
     ],
     [
      "Gaming",
      "เกมมิ่ง"
     ],
     [
      "Accessories",
      "เครื่องประดับและอุปกรณ์เสริม"
     ]
    ]
   },
   {
    "key": "health_beauty_and_pharmacy",
    "label": "Health, beauty and pharmacy",
    "th": "สุขภาพ ความงาม และร้านขายยา",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><rect x=\"17\" y=\"24\" width=\"15\" height=\"25\" rx=\"4\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"20\" y=\"16\" width=\"9\" height=\"8\" rx=\"1.5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"34\" y=\"30\" width=\"16\" height=\"9\" rx=\"4.5\" transform=\"rotate(-35 42 34.5)\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><path d=\"m40 31.5 4.6 6.6\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><path d=\"M21 35h7\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Pharmacy",
      "ร้านขายยา"
     ],
     [
      "Cosmetics",
      "เครื่องสำอาง"
     ],
     [
      "Skincare",
      "ผลิตภัณฑ์ดูแลผิว"
     ],
     [
      "Vitamins",
      "วิตามิน"
     ],
     [
      "Personal care",
      "ผลิตภัณฑ์ดูแลร่างกาย"
     ],
     [
      "Medical devices",
      "เครื่องมือแพทย์"
     ]
    ]
   },
   {
    "key": "home_improvement",
    "label": "Home & Improvement",
    "th": "ของใช้ในบ้านและวัสดุซ่อมแซมตกแต่งบ้าน",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9\"/><path d=\"m18 15 4-4\"/><path d=\"m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5\"/></g></svg>",
    "examples": [
     [
      "Furniture",
      "เฟอร์นิเจอร์"
     ],
     [
      "Home décor",
      "ของตกแต่งบ้าน"
     ],
     [
      "Hardware",
      "อุปกรณ์ฮาร์ดแวร์"
     ],
     [
      "Kitchenware",
      "เครื่องครัว"
     ],
     [
      "Lighting",
      "อุปกรณ์แสงสว่าง"
     ],
     [
      "Garden supplies",
      "อุปกรณ์ทำสวน"
     ]
    ]
   },
   {
    "key": "gifts_stationery",
    "label": "Gifts & Stationery",
    "th": "ของขวัญและเครื่องเขียน",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"8\" width=\"18\" height=\"4\" rx=\"1\"/><path d=\"M12 8v13\"/><path d=\"M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7\"/><path d=\"M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5\"/></g></svg>",
    "examples": [
     [
      "Stationery",
      "เครื่องเขียน"
     ],
     [
      "Gifts",
      "ของขวัญ"
     ],
     [
      "Toys",
      "ของเล่น"
     ],
     [
      "Books",
      "หนังสือ"
     ],
     [
      "Party supplies",
      "อุปกรณ์จัดปาร์ตี้"
     ],
     [
      "Art supplies",
      "อุปกรณ์ศิลปะ"
     ]
    ]
   },
   {
    "key": "sport_fitness_outdoor_equipmen",
    "label": "Sport, Fitness & outdoor equipment",
    "th": "อุปกรณ์กีฬา และกิจกรรมกลางแจ้ง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z\"/><path d=\"m2.5 21.5 1.4-1.4\"/><path d=\"m20.1 3.9 1.4-1.4\"/><path d=\"M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z\"/><path d=\"m9.6 14.4 4.8-4.8\"/></g></svg>",
    "examples": [
     [
      "Sportswear",
      "ชุดกีฬา"
     ],
     [
      "Fitness equipment",
      "อุปกรณ์ฟิตเนส"
     ],
     [
      "Bicycles",
      "จักรยาน"
     ],
     [
      "Camping gear",
      "อุปกรณ์แคมป์ปิ้ง"
     ],
     [
      "Golf",
      "กอล์ฟ"
     ],
     [
      "Running shoes",
      "รองเท้าวิ่ง"
     ]
    ]
   },
   {
    "key": "automotive_parts",
    "label": "Automotive Parts",
    "th": "อะไหล่ยานยนต์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M12 40h40v-6l-6-3-6-8H24l-6 8-6 3z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M25 26h14l4 5H21z\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2\"/><circle cx=\"21\" cy=\"41\" r=\"5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.6\"/><circle cx=\"43\" cy=\"41\" r=\"5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.6\"/></svg>",
    "examples": [
     [
      "Car parts",
      "อะไหล่รถยนต์"
     ],
     [
      "Car accessories",
      "อุปกรณ์แต่งรถ"
     ],
     [
      "Tyres",
      "ยางรถยนต์"
     ],
     [
      "Batteries",
      "แบตเตอรี่"
     ],
     [
      "Lubricants",
      "สารหล่อลื่น"
     ],
     [
      "Motorcycle parts",
      "อะไหล่มอเตอร์ไซค์"
     ]
    ]
   }
  ],
  "who": [
   [
    "Shoppers",
    "นักช้อป"
   ],
   [
    "Families",
    "ครอบครัว"
   ],
   [
    "Tourists",
    "นักท่องเที่ยว"
   ],
   [
    "Online shoppers",
    "นักช้อปออนไลน์"
   ]
  ]
 },
 "wholesale": {
  "kinds": [
   {
    "key": "food_beverage",
    "label": "Food & Beverage",
    "th": "อาหารและเครื่องดื่ม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M20 22h12l-1.5 27a2 2 0 0 1-2 1.9h-5a2 2 0 0 1-2-1.9z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M26 22v-6h6\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><rect x=\"35\" y=\"30\" width=\"12\" height=\"20\" rx=\"3\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><path d=\"M38 30v-2h6v2\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><path d=\"M23 32h6\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Food distribution",
      "จัดจำหน่ายอาหาร"
     ],
     [
      "Beverages",
      "เครื่องดื่ม"
     ],
     [
      "Frozen food",
      "อาหารแช่แข็ง"
     ],
     [
      "Dry goods",
      "สินค้าแห้ง"
     ],
     [
      "Food service supply",
      "อุปกรณ์และวัตถุดิบสำหรับธุรกิจอาหาร"
     ],
     [
      "Imported foods",
      "อาหารนำเข้า"
     ]
    ]
   },
   {
    "key": "household_and_personal_care_go",
    "label": "Household and personal care goods",
    "th": "ของใช้ในบ้านและส่วนตัว",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/></g></svg>",
    "examples": [
     [
      "Cleaning products",
      "ผลิตภัณฑ์ทำความสะอาด"
     ],
     [
      "Personal care",
      "ผลิตภัณฑ์ดูแลร่างกาย"
     ],
     [
      "Paper products",
      "ผลิตภัณฑ์กระดาษ"
     ],
     [
      "Kitchenware",
      "เครื่องครัว"
     ],
     [
      "Toiletries",
      "ของใช้ส่วนตัว"
     ],
     [
      "Baby products",
      "สินค้าเด็กอ่อน"
     ]
    ]
   },
   {
    "key": "building_materials_and_hardwar",
    "label": "Building materials and hardware",
    "th": "วัสดุก่อสร้างและอุปกรณ์ช่าง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><g stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"><rect x=\"14\" y=\"38\" width=\"16\" height=\"10\" rx=\"1.5\" fill=\"#F6A823\"/><rect x=\"32\" y=\"38\" width=\"16\" height=\"10\" rx=\"1.5\" fill=\"#F6A823\"/><rect x=\"23\" y=\"27\" width=\"16\" height=\"10\" rx=\"1.5\" fill=\"#F6A823\"/></g><path d=\"M44 30l6-12 4 2-6 12z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M44 30l-2 4\" stroke=\"#1E3A5F\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>",
    "examples": [
     [
      "Cement",
      "ปูนซีเมนต์"
     ],
     [
      "Steel bars",
      "เหล็กเส้น"
     ],
     [
      "Tiles",
      "กระเบื้อง"
     ],
     [
      "Paint",
      "สีทา"
     ],
     [
      "Plumbing supplies",
      "อุปกรณ์ประปา"
     ],
     [
      "Electrical supplies",
      "อุปกรณ์ไฟฟ้า"
     ]
    ]
   },
   {
    "key": "automotive_parts",
    "label": "Automotive Parts",
    "th": "อะไหล่ยานยนต์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M12 40h40v-6l-6-3-6-8H24l-6 8-6 3z\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M25 26h14l4 5H21z\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2\"/><circle cx=\"21\" cy=\"41\" r=\"5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.6\"/><circle cx=\"43\" cy=\"41\" r=\"5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.6\"/></svg>",
    "examples": [
     [
      "Spare parts",
      "อะไหล่"
     ],
     [
      "Tyres",
      "ยางรถยนต์"
     ],
     [
      "Batteries",
      "แบตเตอรี่"
     ],
     [
      "Lubricants",
      "สารหล่อลื่น"
     ],
     [
      "Car accessories",
      "อุปกรณ์แต่งรถ"
     ],
     [
      "Motorcycle parts",
      "อะไหล่มอเตอร์ไซค์"
     ]
    ]
   },
   {
    "key": "industrial_parts_and_machinery",
    "label": "Industrial parts and machinery",
    "th": "ชิ้นส่วนอุตสาหกรรมและเครื่องจักร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"27\" cy=\"33\" r=\"11\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><circle cx=\"27\" cy=\"33\" r=\"4\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><g stroke=\"#1E3A5F\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M27 17v4\"/><path d=\"M27 45v4\"/><path d=\"M11 33h4\"/><path d=\"M39 33h4\"/><path d=\"m15.7 21.7 2.8 2.8\"/><path d=\"m35.5 41.5 2.8 2.8\"/><path d=\"m15.7 44.3 2.8-2.8\"/><path d=\"m35.5 24.5 2.8-2.8\"/></g><circle cx=\"45\" cy=\"22\" r=\"6\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><circle cx=\"45\" cy=\"22\" r=\"2\" fill=\"#fff\"/></svg>",
    "examples": [
     [
      "Bearings",
      "ตลับลูกปืน"
     ],
     [
      "Pumps",
      "ปั๊ม"
     ],
     [
      "Valves",
      "วาล์ว"
     ],
     [
      "Power tools",
      "เครื่องมือช่างไฟฟ้า"
     ],
     [
      "Industrial machinery",
      "เครื่องจักรอุตสาหกรรม"
     ],
     [
      "Spare parts",
      "อะไหล่"
     ]
    ]
   },
   {
    "key": "chemicals_and_plastics",
    "label": "Chemicals and plastics",
    "th": "เคมีภัณฑ์และพลาสติก",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><path d=\"M27 16h10M29 16v12L19 46a3 3 0 0 0 2.6 4.5h20.8A3 3 0 0 0 45 46L35 28V16\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><path d=\"M23.5 40h17l3.6 6.4a2 2 0 0 1-1.8 3H21.7a2 2 0 0 1-1.8-3z\" fill=\"#93C5FD\"/><circle cx=\"30\" cy=\"44\" r=\"1.8\" fill=\"#fff\"/><circle cx=\"36\" cy=\"42\" r=\"1.3\" fill=\"#fff\"/></svg>",
    "examples": [
     [
      "Industrial chemicals",
      "เคมีภัณฑ์อุตสาหกรรม"
     ],
     [
      "Plastic resins",
      "เม็ดพลาสติก"
     ],
     [
      "Solvents",
      "ตัวทำละลาย"
     ],
     [
      "Fertilizers",
      "ปุ๋ย"
     ],
     [
      "Packaging materials",
      "วัสดุบรรจุภัณฑ์"
     ],
     [
      "Lab chemicals",
      "สารเคมีห้องปฏิบัติการ"
     ]
    ]
   },
   {
    "key": "medical_supplies",
    "label": "Medical supplies",
    "th": "เวชภัณฑ์และอุปกรณ์แพทย์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#FCA5A5\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"15\" rx=\"2\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/><path d=\"M12 10v7\"/><path d=\"M8.5 13.5h7\"/></g></svg>",
    "examples": [
     [
      "Medical devices",
      "เครื่องมือแพทย์"
     ],
     [
      "Disposables",
      "สินค้าชนิดใช้แล้วทิ้ง"
     ],
     [
      "Hospital equipment",
      "อุปกรณ์โรงพยาบาล"
     ],
     [
      "Lab supplies",
      "อุปกรณ์ห้องปฏิบัติการ"
     ],
     [
      "Pharmaceuticals",
      "ผลิตภัณฑ์ยา"
     ],
     [
      "Dental supplies",
      "วัสดุทันตกรรม"
     ]
    ]
   },
   {
    "key": "electronics_and_it_equipment",
    "label": "Electronics and IT equipment",
    "th": "อิเล็กทรอนิกส์และไอที",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><rect x=\"20\" y=\"20\" width=\"24\" height=\"24\" rx=\"3\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><rect x=\"26\" y=\"26\" width=\"12\" height=\"12\" rx=\"1.5\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2\"/><g stroke=\"#1E3A5F\" stroke-width=\"2.4\" stroke-linecap=\"round\"><path d=\"M26 14v6M32 14v6M38 14v6M26 44v6M32 44v6M38 44v6M14 26h6M14 32h6M14 38h6M44 26h6M44 32h6M44 38h6\"/></g></svg>",
    "examples": [
     [
      "Computers",
      "คอมพิวเตอร์"
     ],
     [
      "Networking",
      "ระบบเครือข่าย"
     ],
     [
      "Components",
      "ชิ้นส่วนและส่วนประกอบ"
     ],
     [
      "Mobile devices",
      "อุปกรณ์พกพา"
     ],
     [
      "Office equipment",
      "อุปกรณ์สำนักงาน"
     ],
     [
      "CCTV",
      "กล้องวงจรปิด"
     ]
    ]
   },
   {
    "key": "farm_products",
    "label": "Farm products",
    "th": "สินค้าเกษตร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 20h10\"/><path d=\"M10 20c5.5-2.5.8-6.4 3-10\"/><path d=\"M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z\"/><path d=\"M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z\"/></g></svg>",
    "examples": [
     [
      "Rice",
      "ข้าว"
     ],
     [
      "Fruits",
      "ผลไม้"
     ],
     [
      "Vegetables",
      "ผัก"
     ],
     [
      "Animal feed",
      "อาหารสัตว์"
     ],
     [
      "Seeds",
      "เมล็ดพันธุ์"
     ],
     [
      "Rubber",
      "ยางพารา"
     ]
    ]
   },
   {
    "key": "import_and_export_trading",
    "label": "Import and export trading",
    "th": "นำเข้าและส่งออก",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/></g></svg>",
    "examples": [
     [
      "Import",
      "นำเข้า"
     ],
     [
      "Export",
      "ส่งออก"
     ],
     [
      "Sourcing",
      "จัดหาสินค้า"
     ],
     [
      "Trading agent",
      "ตัวแทนซื้อขายสินค้า"
     ],
     [
      "Cross-border trade",
      "การค้าข้ามพรมแดน"
     ],
     [
      "Re-export",
      "ส่งออกต่อ"
     ]
    ]
   }
  ],
  "who": [
   [
    "Retailers",
    "ร้านค้าปลีก"
   ],
   [
    "Restaurants & hotels",
    "ร้านอาหารและโรงแรม"
   ],
   [
    "Modern trade",
    "โมเดิร์นเทรด"
   ],
   [
    "Traditional trade",
    "ร้านค้าปลีกแบบดั้งเดิม"
   ]
  ]
 },
 "professional_services": {
  "kinds": [
   {
    "key": "accounting_audit_tax",
    "label": "Accounting, Audit & Tax",
    "th": "บัญชี ตรวจสอบและภาษี",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><path d=\"M8 6h8\"/><path d=\"M16 14v4\"/><path d=\"M16 10h.01\"/><path d=\"M12 10h.01\"/><path d=\"M8 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M8 14h.01\"/><path d=\"M12 18h.01\"/><path d=\"M8 18h.01\"/></g></svg>",
    "examples": [
     [
      "Bookkeeping",
      "บริการทำบัญชี"
     ],
     [
      "Audit",
      "ตรวจสอบบัญชี"
     ],
     [
      "Tax advisory",
      "ที่ปรึกษาภาษี"
     ],
     [
      "Payroll",
      "การจัดการเงินเดือน"
     ],
     [
      "Company registration",
      "จดทะเบียนบริษัท"
     ],
     [
      "Financial statements",
      "งบการเงิน"
     ]
    ]
   },
   {
    "key": "legal_services",
    "label": "Legal Services",
    "th": "บริการกฎหมาย",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z\"/><path d=\"m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z\"/><path d=\"M7 21h10\"/><path d=\"M12 3v18\"/><path d=\"M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2\"/></g></svg>",
    "examples": [
     [
      "Corporate law",
      "กฎหมายบริษัท"
     ],
     [
      "Contracts",
      "สัญญา"
     ],
     [
      "Litigation",
      "ดำเนินคดี"
     ],
     [
      "Intellectual property",
      "ทรัพย์สินทางปัญญา"
     ],
     [
      "Work permits",
      "ใบอนุญาตทำงาน"
     ],
     [
      "M&A legal",
      "กฎหมายควบรวมและซื้อกิจการ"
     ]
    ]
   },
   {
    "key": "business_management_consulting",
    "label": "Business & Management Consulting",
    "th": "ที่ปรึกษาธุรกิจ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 3h20\"/><path d=\"M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3\"/><path d=\"m7 21 5-5 5 5\"/><path d=\"M8 11l3-3 2 2 3-3\"/></g></svg>",
    "examples": [
     [
      "Strategy",
      "กลยุทธ์"
     ],
     [
      "Operations",
      "การดำเนินงาน"
     ],
     [
      "Business plans",
      "แผนธุรกิจ"
     ],
     [
      "Process improvement",
      "ปรับปรุงกระบวนการทำงาน"
     ],
     [
      "Market entry",
      "บริการเข้าสู่ตลาด"
     ],
     [
      "Change management",
      "บริหารการเปลี่ยนแปลง"
     ]
    ]
   },
   {
    "key": "marketing_advertising_public_r",
    "label": "Marketing, Advertising & Public Relations",
    "th": "การตลาด โฆษณาและ PR",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m3 11 18-5v12L3 14v-3z\"/><path d=\"M11.6 16.8a3 3 0 1 1-5.8-1.6\"/></g></svg>",
    "examples": [
     [
      "Digital marketing",
      "การตลาดดิจิทัล"
     ],
     [
      "Advertising",
      "โฆษณา"
     ],
     [
      "Public relations",
      "ประชาสัมพันธ์"
     ],
     [
      "Social media",
      "โซเชียลมีเดีย"
     ],
     [
      "Events",
      "งานอีเวนต์"
     ],
     [
      "Branding",
      "สร้างแบรนด์"
     ]
    ]
   },
   {
    "key": "engineering_technical_services",
    "label": "Engineering & Technical Services",
    "th": "วิศวกรรมและเทคนิค",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20 4 4l16 16Z\"/><path d=\"M8 16h3.5\"/><path d=\"M8 12v4\"/><path d=\"M4 8h2\"/><path d=\"M4 12h2\"/></g></svg>",
    "examples": [
     [
      "Engineering design",
      "ออกแบบทางวิศวกรรม"
     ],
     [
      "Inspection",
      "บริการตรวจสอบ"
     ],
     [
      "Testing",
      "บริการทดสอบ"
     ],
     [
      "Project management",
      "บริหารโครงการ"
     ],
     [
      "Energy audits",
      "ตรวจประเมินการใช้พลังงาน"
     ],
     [
      "Surveying",
      "งานสำรวจ"
     ]
    ]
   },
   {
    "key": "recruitment_talent_acquisition",
    "label": "Recruitment & Talent Acquisition",
    "th": "สรรหาบุคลากร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><path d=\"M16 3.13a4 4 0 0 1 0 7.75\"/></g></svg>",
    "examples": [
     [
      "Recruitment",
      "บริการสรรหาบุคลากร"
     ],
     [
      "Executive search",
      "สรรหาผู้บริหาร"
     ],
     [
      "Staffing",
      "จัดหาพนักงาน"
     ],
     [
      "HR outsourcing",
      "บริการเอาต์ซอร์ส HR"
     ],
     [
      "Temporary staff",
      "พนักงานชั่วคราว"
     ],
     [
      "Payroll services",
      "บริการจัดทำเงินเดือน"
     ]
    ]
   },
   {
    "key": "education_training",
    "label": "Education & Training",
    "th": "การศึกษาและฝึกอบรม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21.42 10.92a1 1 0 0 0-.02-1.84L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.83l8.57 3.91a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/></g></svg>",
    "examples": [
     [
      "Corporate training",
      "ฝึกอบรมองค์กร"
     ],
     [
      "Workshops",
      "เวิร์กช็อป"
     ],
     [
      "Soft skills",
      "ทักษะซอฟต์สกิล"
     ],
     [
      "Leadership training",
      "อบรมภาวะผู้นำ"
     ],
     [
      "Certifications",
      "การรับรองมาตรฐาน"
     ],
     [
      "E-learning",
      "การเรียนออนไลน์"
     ]
    ]
   },
   {
    "key": "facility_management_security_c",
    "label": "Facility Management, Security & Cleaning",
    "th": "บริหารอาคาร รปภ. และทำความสะอาด",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/></g></svg>",
    "examples": [
     [
      "Cleaning services",
      "บริการทำความสะอาด"
     ],
     [
      "Security guards",
      "พนักงานรักษาความปลอดภัย"
     ],
     [
      "Facility management",
      "บริหารจัดการอาคาร"
     ],
     [
      "Pest control",
      "บริการกำจัดแมลงและสัตว์รบกวน"
     ],
     [
      "Maintenance",
      "บำรุงรักษา"
     ],
     [
      "Landscaping",
      "จัดสวนและภูมิทัศน์"
     ]
    ]
   },
   {
    "key": "design_creative_services",
    "label": "Design & Creative Services",
    "th": "ออกแบบและงานสร้างสรรค์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\"/><circle cx=\"13.5\" cy=\"6.5\" r=\".5\"/><circle cx=\"17.5\" cy=\"10.5\" r=\".5\"/><circle cx=\"6.5\" cy=\"12.5\" r=\".5\"/><circle cx=\"8.5\" cy=\"7.5\" r=\".5\"/></g></svg>",
    "examples": [
     [
      "Graphic design",
      "ออกแบบกราฟิก"
     ],
     [
      "Interior design",
      "ออกแบบตกแต่งภายใน"
     ],
     [
      "Video production",
      "ผลิตวิดีโอ"
     ],
     [
      "Photography",
      "บริการถ่ายภาพ"
     ],
     [
      "Branding",
      "สร้างแบรนด์"
     ],
     [
      "UX design",
      "ออกแบบ UX"
     ]
    ]
   }
  ],
  "who": [
   [
    "SMEs",
    "ธุรกิจ SMEs"
   ],
   [
    "Corporates",
    "องค์กรธุรกิจ"
   ],
   [
    "Foreign investors",
    "นักลงทุนต่างชาติ"
   ],
   [
    "Start-ups",
    "สตาร์ทอัพ"
   ]
  ]
 },
 "technology": {
  "kinds": [
   {
    "key": "software_and_saas",
    "label": "Software and SaaS",
    "th": "ซอฟต์แวร์และ SaaS",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z\"/></g></svg>",
    "examples": [
     [
      "SaaS",
      "SaaS"
     ],
     [
      "ERP",
      "ERP"
     ],
     [
      "Accounting software",
      "ซอฟต์แวร์บัญชี"
     ],
     [
      "HR software",
      "ซอฟต์แวร์ HR"
     ],
     [
      "POS systems",
      "ระบบ POS"
     ],
     [
      "Custom software",
      "ซอฟต์แวร์สั่งทำ"
     ]
    ]
   },
   {
    "key": "it_services_and_support",
    "label": "IT services and support",
    "th": "บริการไอที",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z\"/><path d=\"M21 16v2a4 4 0 0 1-4 4h-5\"/></g></svg>",
    "examples": [
     [
      "IT support",
      "บริการซัพพอร์ต IT"
     ],
     [
      "Managed services",
      "บริการบริหารจัดการระบบ"
     ],
     [
      "Cloud services",
      "บริการคลาวด์"
     ],
     [
      "Network setup",
      "ติดตั้งระบบเครือข่าย"
     ],
     [
      "System integration",
      "วางระบบและเชื่อมต่อระบบ"
     ],
     [
      "IT outsourcing",
      "บริการเอาต์ซอร์ส IT"
     ]
    ]
   },
   {
    "key": "e_commerce_and_online_platform",
    "label": "E-commerce and online platforms",
    "th": "อีคอมเมิร์ซและแพลตฟอร์ม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"8\" cy=\"21\" r=\"1\"/><circle cx=\"19\" cy=\"21\" r=\"1\"/><path d=\"M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12\"/></g></svg>",
    "examples": [
     [
      "Online marketplace",
      "ตลาดออนไลน์"
     ],
     [
      "E-commerce store",
      "ร้านค้าอีคอมเมิร์ซ"
     ],
     [
      "Booking platform",
      "แพลตฟอร์มจอง"
     ],
     [
      "Payment services",
      "บริการรับชำระเงิน"
     ],
     [
      "Online ads",
      "โฆษณาออนไลน์"
     ],
     [
      "Subscriptions",
      "บริการสมัครสมาชิก"
     ]
    ]
   },
   {
    "key": "apps_and_digital_media",
    "label": "Apps and digital media",
    "th": "แอปและสื่อดิจิทัล",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\"/><path d=\"M12 18h.01\"/></g></svg>",
    "examples": [
     [
      "Mobile apps",
      "แอปพลิเคชันมือถือ"
     ],
     [
      "Games",
      "เกม"
     ],
     [
      "Digital content",
      "คอนเทนต์ดิจิทัล"
     ],
     [
      "Streaming",
      "สตรีมมิง"
     ],
     [
      "Online media",
      "สื่อออนไลน์"
     ],
     [
      "Social media",
      "โซเชียลมีเดีย"
     ]
    ]
   },
   {
    "key": "telecom_and_internet",
    "label": "Telecom and internet",
    "th": "โทรคมนาคมและอินเทอร์เน็ต",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 20h.01\"/><path d=\"M2 8.82a15 15 0 0 1 20 0\"/><path d=\"M5 12.859a10 10 0 0 1 14 0\"/><path d=\"M8.5 16.429a5 5 0 0 1 7 0\"/></g></svg>",
    "examples": [
     [
      "Internet services",
      "บริการอินเทอร์เน็ต"
     ],
     [
      "Fibre network",
      "เครือข่ายไฟเบอร์"
     ],
     [
      "Data centre",
      "ศูนย์ข้อมูล"
     ],
     [
      "Mobile services",
      "บริการมือถือ"
     ],
     [
      "VoIP",
      "VoIP"
     ],
     [
      "Satellite",
      "ดาวเทียม"
     ]
    ]
   },
   {
    "key": "data_ai_and_cybersecurity",
    "label": "Data, AI and cybersecurity",
    "th": "ข้อมูล AI และความปลอดภัยไซเบอร์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\"/><path d=\"M7 11V7a5 5 0 0 1 10 0v4\"/><path d=\"M12 15v2\"/></g></svg>",
    "examples": [
     [
      "Data analytics",
      "วิเคราะห์ข้อมูล"
     ],
     [
      "AI solutions",
      "โซลูชัน AI"
     ],
     [
      "Cybersecurity",
      "ความปลอดภัยไซเบอร์"
     ],
     [
      "Machine learning",
      "แมชชีนเลิร์นนิง"
     ],
     [
      "Cloud security",
      "ความปลอดภัยบนคลาวด์"
     ],
     [
      "Penetration testing",
      "ทดสอบเจาะระบบ"
     ]
    ]
   },
   {
    "key": "hardware_and_devices",
    "label": "Hardware and devices",
    "th": "ฮาร์ดแวร์และอุปกรณ์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"18\" height=\"12\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M2 20h20\"/></g></svg>",
    "examples": [
     [
      "Computers",
      "คอมพิวเตอร์"
     ],
     [
      "IoT devices",
      "อุปกรณ์ IoT"
     ],
     [
      "Smart devices",
      "อุปกรณ์อัจฉริยะ"
     ],
     [
      "Servers",
      "เซิร์ฟเวอร์"
     ],
     [
      "Networking equipment",
      "อุปกรณ์เครือข่าย"
     ],
     [
      "Electronics repair",
      "ซ่อมอุปกรณ์อิเล็กทรอนิกส์"
     ]
    ]
   }
  ],
  "who": [
   [
    "SMEs",
    "ธุรกิจ SMEs"
   ],
   [
    "Corporates",
    "องค์กรธุรกิจ"
   ],
   [
    "Consumers",
    "ผู้บริโภค"
   ],
   [
    "Government",
    "หน่วยงานภาครัฐ"
   ]
  ]
 },
 "restaurant": {
  "kinds": [
   {
    "key": "restaurants_dining",
    "label": "Restaurants & Dining",
    "th": "ร้านอาหารและภัตตาคาร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2\"/><path d=\"M7 2v20\"/><path d=\"M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7\"/></g></svg>",
    "examples": [
     [
      "Thai cuisine",
      "อาหารไทย"
     ],
     [
      "Fine dining",
      "ร้านอาหารไฟน์ไดนิ่ง"
     ],
     [
      "Family restaurant",
      "ร้านอาหารสำหรับครอบครัว"
     ],
     [
      "Seafood",
      "อาหารทะเล"
     ],
     [
      "Buffet",
      "บุฟเฟต์"
     ],
     [
      "Private dining rooms",
      "ห้องอาหารส่วนตัว"
     ]
    ]
   },
   {
    "key": "bars_nightlife",
    "label": "Bars & Nightlife",
    "th": "บาร์และสถานบันเทิง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17 11h1a3 3 0 0 1 0 6h-1\"/><path d=\"M9 12v6\"/><path d=\"M13 12v6\"/><path d=\"M14 7.5c-1 0-1.44.5-3 .5s-2-.5-3-.5-1.72.5-2.5.5a2.5 2.5 0 0 1 0-5c.78 0 1.57.5 2.5.5S9.44 2 11 2s2 1.5 3 1.5 1.72-.5 2.5-.5a2.5 2.5 0 0 1 0 5c-.78 0-1.5-.5-2.5-.5Z\"/><path d=\"M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8\"/></g></svg>",
    "examples": [
     [
      "Cocktail bar",
      "บาร์ค็อกเทล"
     ],
     [
      "Craft beer",
      "คราฟต์เบียร์"
     ],
     [
      "Live music",
      "ดนตรีสด"
     ],
     [
      "Rooftop bar",
      "รูฟท็อปบาร์"
     ],
     [
      "Wine bar",
      "ไวน์บาร์"
     ],
     [
      "Nightclub",
      "ไนต์คลับ"
     ]
    ]
   },
   {
    "key": "cafes_bakeries",
    "label": "Cafés & Bakeries",
    "th": "คาเฟ่และเบเกอรี่",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 2v2\"/><path d=\"M14 2v2\"/><path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\"/><path d=\"M6 2v2\"/></g></svg>",
    "examples": [
     [
      "Specialty coffee",
      "กาแฟสเปเชียลตี้"
     ],
     [
      "Bakery",
      "ร้านเบเกอรี่"
     ],
     [
      "Cakes & pastries",
      "เค้กและเพสตรี้"
     ],
     [
      "Brunch",
      "อาหารมื้อสาย"
     ],
     [
      "Coffee roasting",
      "คั่วกาแฟ"
     ],
     [
      "Desserts",
      "ขนมหวาน"
     ]
    ]
   },
   {
    "key": "juice_tea_beverage",
    "label": "Juice, Tea & Beverage",
    "th": "น้ำผลไม้ ชา และเครื่องดื่ม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8\"/><path d=\"M5 8h14\"/><path d=\"M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0\"/><path d=\"m12 8 1-6h2\"/></g></svg>",
    "examples": [
     [
      "Bubble tea",
      "ชานมไข่มุก"
     ],
     [
      "Fresh juice",
      "น้ำผลไม้สด"
     ],
     [
      "Smoothies",
      "สมูทตี้"
     ],
     [
      "Thai tea",
      "ชาไทย"
     ],
     [
      "Kombucha",
      "คอมบูชา"
     ],
     [
      "Coconut drinks",
      "เครื่องดื่มจากมะพร้าว"
     ]
    ]
   },
   {
    "key": "fast_food_takeaway",
    "label": "Fast Food & Takeaway",
    "th": "ฟาสต์ฟู้ดและอาหารซื้อกลับ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 16H4a2 2 0 1 1 0-4h16a2 2 0 1 1 0 4h-4.25\"/><path d=\"M5 12a2 2 0 0 1-2-2 9 7 0 0 1 18 0 2 2 0 0 1-2 2\"/><path d=\"M5 16a2 2 0 0 0-2 2 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 2 2 0 0 0-2-2\"/><path d=\"m6.67 12 6.13 4.6a2 2 0 0 0 2.8-.4l3.15-4.2\"/></g></svg>",
    "examples": [
     [
      "Fried chicken",
      "ไก่ทอด"
     ],
     [
      "Burgers",
      "เบอร์เกอร์"
     ],
     [
      "Pizza",
      "พิซซ่า"
     ],
     [
      "Noodles to go",
      "ก๋วยเตี๋ยวสั่งกลับบ้าน"
     ],
     [
      "Sandwiches",
      "แซนด์วิช"
     ],
     [
      "Drive-through",
      "ไดรฟ์ทรู"
     ]
    ]
   },
   {
    "key": "street_food_food_kiosks",
    "label": "Street Food & Food Kiosks",
    "th": "อาหารริมทางและซุ้มอาหาร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"44\" cy=\"22\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7\"/><path d=\"M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8\"/><path d=\"M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4\"/><path d=\"M2 7h20\"/><path d=\"M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7\"/></g></svg>",
    "examples": [
     [
      "Food stalls",
      "ร้านอาหารแผงลอย"
     ],
     [
      "Food court kiosks",
      "ซุ้มอาหารในฟู้ดคอร์ท"
     ],
     [
      "Grilled skewers",
      "อาหารปิ้งย่างเสียบไม้"
     ],
     [
      "Noodle carts",
      "รถเข็นขายก๋วยเตี๋ยว"
     ],
     [
      "Night market stalls",
      "ร้านค้าในตลาดนัดกลางคืน"
     ],
     [
      "Mall kiosks",
      "คีออสในห้าง"
     ]
    ]
   },
   {
    "key": "cloud_kitchens_food_delivery",
    "label": "Cloud Kitchens & Food Delivery",
    "th": "คลาวด์คิทเช่น",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"18.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"5.5\" cy=\"17.5\" r=\"3.5\"/><circle cx=\"15\" cy=\"5\" r=\"1\"/><path d=\"M12 17.5V14l-3-3 4-3 2 3h2\"/></g></svg>",
    "examples": [
     [
      "Delivery-only kitchen",
      "ครัวเดลิเวอรี"
     ],
     [
      "Virtual brands",
      "แบรนด์เสมือน"
     ],
     [
      "Meal boxes",
      "อาหารกล่อง"
     ],
     [
      "Office lunch delivery",
      "บริการส่งอาหารกลางวันถึงออฟฟิศ"
     ],
     [
      "Meal prep",
      "เตรียมอาหาร"
     ],
     [
      "Party trays",
      "ชุดอาหารจัดเลี้ยงแบบถาด"
     ]
    ]
   }
  ],
  "who": [
   [
    "Office workers",
    "พนักงานออฟฟิศ"
   ],
   [
    "Families",
    "ครอบครัว"
   ],
   [
    "Tourists",
    "นักท่องเที่ยว"
   ],
   [
    "Students",
    "นักเรียนและนักศึกษา"
   ]
  ]
 },
 "hotel": {
  "kinds": [
   {
    "key": "hotels_resorts",
    "label": "Hotels & Resorts",
    "th": "โรงแรมและรีสอร์ท",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 22v-6.57\"/><path d=\"M12 11h.01\"/><path d=\"M12 7h.01\"/><path d=\"M14 15.43V22\"/><path d=\"M15 16a5 5 0 0 0-6 0\"/><path d=\"M16 11h.01\"/><path d=\"M16 7h.01\"/><path d=\"M8 11h.01\"/><path d=\"M8 7h.01\"/><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/></g></svg>",
    "examples": [
     [
      "Beach resort",
      "รีสอร์ตริมทะเล"
     ],
     [
      "City hotel",
      "โรงแรมในเมือง"
     ],
     [
      "Meetings & events",
      "ประชุมและจัดงาน"
     ],
     [
      "Wedding venue",
      "สถานที่จัดงานแต่งงาน"
     ],
     [
      "Spa",
      "สปา"
     ],
     [
      "Pool villas",
      "พูลวิลล่า"
     ]
    ]
   },
   {
    "key": "boutique_hotels",
    "label": "Boutique Hotels",
    "th": "โรงแรมขนาดเล็ก",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8\"/><path d=\"M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4\"/><path d=\"M12 4v6\"/><path d=\"M2 18h20\"/></g></svg>",
    "examples": [
     [
      "Design hotel",
      "โรงแรมดีไซน์"
     ],
     [
      "Heritage building",
      "อาคารอนุรักษ์"
     ],
     [
      "Rooftop bar",
      "รูฟท็อปบาร์"
     ],
     [
      "Small luxury hotel",
      "โรงแรมหรูขนาดเล็ก"
     ],
     [
      "Local experiences",
      "ท่องเที่ยววิถีท้องถิ่น"
     ],
     [
      "Long stays",
      "ที่พักระยะยาว"
     ]
    ]
   },
   {
    "key": "hostels_guesthouses",
    "label": "Hostels & Guesthouses",
    "th": "โฮสเทลและเกสต์เฮาส์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z\"/><path d=\"M8 10h8\"/><path d=\"M8 18h8\"/><path d=\"M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6\"/><path d=\"M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2\"/></g></svg>",
    "examples": [
     [
      "Dorm beds",
      "เตียงในหอพัก"
     ],
     [
      "Private rooms",
      "ห้องส่วนตัว"
     ],
     [
      "Backpacker hostel",
      "โฮสเทลสำหรับแบ็กแพ็กเกอร์"
     ],
     [
      "Family guesthouse",
      "เกสต์เฮาส์สำหรับครอบครัว"
     ],
     [
      "Long stays",
      "ที่พักระยะยาว"
     ],
     [
      "Co-living",
      "ที่พักอาศัยร่วม"
     ]
    ]
   },
   {
    "key": "camping_glamping",
    "label": "Camping & Glamping",
    "th": "แคมปิงและแกลมปิง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3.5 21 14 3\"/><path d=\"M20.5 21 10 3\"/><path d=\"M15.5 21 12 15l-3.5 6\"/><path d=\"M2 21h20\"/></g></svg>",
    "examples": [
     [
      "Glamping tents",
      "เต็นท์แกลมปิ้ง"
     ],
     [
      "Campsite",
      "ลานกางเต็นท์"
     ],
     [
      "Tree houses",
      "บ้านต้นไม้"
     ],
     [
      "Eco camp",
      "ค่ายรักษ์สิ่งแวดล้อม"
     ],
     [
      "Caravan park",
      "ลานจอดรถบ้าน"
     ],
     [
      "Outdoor activities",
      "กิจกรรมกลางแจ้ง"
     ]
    ]
   }
  ],
  "who": [
   [
    "Leisure travellers",
    "นักท่องเที่ยวเพื่อพักผ่อน"
   ],
   [
    "Business travellers",
    "นักเดินทางธุรกิจ"
   ],
   [
    "Tour operators",
    "ผู้ประกอบการทัวร์"
   ],
   [
    "Event organisers",
    "ผู้จัดงานอีเวนต์"
   ]
  ]
 },
 "agriculture": {
  "kinds": [
   {
    "key": "food_manufacturing_processing",
    "label": "Food Manufacturing & Processing",
    "th": "ผลิตและแปรรูปอาหาร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 12h.01\"/><path d=\"M8 7h8\"/><path d=\"M6 7v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7\"/><path d=\"m9 3 1 4\"/><path d=\"m15 3-1 4\"/></g></svg>",
    "examples": [
     [
      "Rice milling",
      "สีข้าว"
     ],
     [
      "Fruit processing",
      "แปรรูปผลไม้"
     ],
     [
      "Animal feed",
      "อาหารสัตว์"
     ],
     [
      "Sugar",
      "น้ำตาล"
     ],
     [
      "Tapioca starch",
      "แป้งมันสำปะหลัง"
     ],
     [
      "Palm oil",
      "น้ำมันปาล์ม"
     ]
    ]
   },
   {
    "key": "agricultural_machinery_equipme",
    "label": "Agricultural Machinery, Equipment & Services",
    "th": "เครื่องจักร อุปกรณ์และบริการเกษตร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m10 11 11 .9a1 1 0 0 1 .8 1.1l-.665 4.158a1 1 0 0 1-.988.842H20\"/><path d=\"M16 18h-5\"/><path d=\"M18 5a1 1 0 0 0-1 1v5.573\"/><path d=\"M3 4h8.129a1 1 0 0 1 .99.863L13 11.246\"/><path d=\"M4 11V4\"/><path d=\"M7 15h.01\"/><path d=\"M8 10.1V4\"/><circle cx=\"18\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"15\" r=\"5\"/></g></svg>",
    "examples": [
     [
      "Tractors",
      "รถแทรกเตอร์"
     ],
     [
      "Irrigation systems",
      "ระบบชลประทาน"
     ],
     [
      "Harvesters",
      "เครื่องเก็บเกี่ยว"
     ],
     [
      "Spraying drones",
      "โดรนพ่นสาร"
     ],
     [
      "Equipment rental",
      "เช่าอุปกรณ์"
     ],
     [
      "Farm services",
      "บริการด้านการเกษตร"
     ]
    ]
   },
   {
    "key": "agricultural_chemicals_fertili",
    "label": "Agricultural Chemicals & Fertilizers",
    "th": "เคมีเกษตรและปุ๋ย",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2\"/><path d=\"M6.453 15h11.094\"/><path d=\"M8.5 2h7\"/></g></svg>",
    "examples": [
     [
      "Fertilizers",
      "ปุ๋ย"
     ],
     [
      "Pesticides",
      "สารกำจัดศัตรูพืช"
     ],
     [
      "Organic fertilizer",
      "ปุ๋ยอินทรีย์"
     ],
     [
      "Seeds",
      "เมล็ดพันธุ์"
     ],
     [
      "Plant nutrients",
      "ธาตุอาหารพืช"
     ],
     [
      "Soil treatment",
      "ปรับปรุงดิน"
     ]
    ]
   },
   {
    "key": "agricultural_trading_distribut",
    "label": "Agricultural Trading & Distribution",
    "th": "จัดจำหน่ายสินค้าเกษตร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m11 17 2 2a1 1 0 1 0 3-3\"/><path d=\"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4\"/><path d=\"m21 3 1 11h-2\"/><path d=\"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3\"/><path d=\"M3 4h8\"/></g></svg>",
    "examples": [
     [
      "Crop trading",
      "ซื้อขายพืชผล"
     ],
     [
      "Rice export",
      "ส่งออกข้าว"
     ],
     [
      "Fruit export",
      "ส่งออกผลไม้"
     ],
     [
      "Rubber trading",
      "ซื้อขายยาง"
     ],
     [
      "Farm supplies",
      "อุปกรณ์และปัจจัยการเกษตร"
     ],
     [
      "Cold storage",
      "ห้องเย็น"
     ]
    ]
   }
  ],
  "who": [
   [
    "Food processors",
    "ผู้แปรรูปอาหาร"
   ],
   [
    "Exporters",
    "ผู้ส่งออก"
   ],
   [
    "Farmers",
    "เกษตรกร"
   ],
   [
    "Wholesalers",
    "ผู้ค้าส่ง"
   ]
  ]
 },
 "food_processing": {
  "kinds": [
   {
    "key": "meat_seafood_products",
    "label": "Meat & Seafood Products",
    "th": "ผลิตภัณฑ์เนื้อสัตว์และอาหารทะเล",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3\"/><path d=\"m18.5 6 2.19 4.5a6.48 6.48 0 0 1-2.29 7.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5\"/><circle cx=\"12.5\" cy=\"8.5\" r=\"2.5\"/></g></svg>",
    "examples": [
     [
      "Processed chicken",
      "ไก่แปรรูป"
     ],
     [
      "Frozen shrimp",
      "กุ้งแช่แข็ง"
     ],
     [
      "Sausages",
      "ไส้กรอก"
     ],
     [
      "Canned tuna",
      "ปลาทูน่ากระป๋อง"
     ],
     [
      "Surimi",
      "ซูริมิ"
     ],
     [
      "Marinated meat",
      "เนื้อสัตว์หมัก"
     ]
    ]
   },
   {
    "key": "frozen_ready_meals",
    "label": "Frozen & Ready Meals",
    "th": "อาหารแช่แข็งและพร้อมทาน",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m10 20-1.25-2.5L6 18\"/><path d=\"M10 4 8.75 6.5 6 6\"/><path d=\"m14 20 1.25-2.5L18 18\"/><path d=\"m14 4 1.25 2.5L18 6\"/><path d=\"m17 21-3-6h-4\"/><path d=\"m17 3-3 6 1.5 3\"/><path d=\"M2 12h6.5L10 9\"/><path d=\"m20 10-1.5 2 1.5 2\"/><path d=\"M22 12h-6.5L14 15\"/><path d=\"m4 10 1.5 2L4 14\"/><path d=\"m7 21 3-6-1.5-3\"/><path d=\"m7 3 3 6h4\"/></g></svg>",
    "examples": [
     [
      "Frozen meals",
      "อาหารสำเร็จรูปแช่แข็ง"
     ],
     [
      "Ready-to-eat",
      "อาหารพร้อมรับประทาน"
     ],
     [
      "Dim sum",
      "ติ่มซำ"
     ],
     [
      "Frozen dumplings",
      "เกี๊ยวแช่แข็ง"
     ],
     [
      "Retort pouch meals",
      "อาหารพร้อมทานในถุงรีทอร์ท"
     ],
     [
      "Meal kits",
      "ชุดวัตถุดิบพร้อมปรุง"
     ]
    ]
   },
   {
    "key": "snacks_bakery_products",
    "label": "Snacks & Bakery Products",
    "th": "ขนมและเบเกอรี่",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5\"/><path d=\"M8.5 8.5v.01\"/><path d=\"M16 15.5v.01\"/><path d=\"M12 12v.01\"/><path d=\"M11 17v.01\"/><path d=\"M7 14v.01\"/></g></svg>",
    "examples": [
     [
      "Snacks",
      "ขนมขบเคี้ยว"
     ],
     [
      "Biscuits",
      "บิสกิต"
     ],
     [
      "Bread",
      "ขนมปัง"
     ],
     [
      "Chips",
      "มันฝรั่งทอดกรอบ"
     ],
     [
      "Dried fruit snacks",
      "ขนมผลไม้อบแห้ง"
     ],
     [
      "Cakes",
      "เค้ก"
     ]
    ]
   },
   {
    "key": "sauces_seasonings",
    "label": "Sauces & Seasonings",
    "th": "ซอสและเครื่องปรุง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z\"/><path d=\"M7 21h10\"/><path d=\"M19.5 12 22 6\"/><path d=\"M16.25 3c.27.1.8.53.75 1.36-.06.83-.93 1.2-1 2.02-.05.78.34 1.24.73 1.62\"/><path d=\"M11.25 3c.27.1.8.53.74 1.36-.05.83-.93 1.2-.98 2.02-.06.78.33 1.24.72 1.62\"/><path d=\"M6.25 3c.27.1.8.53.75 1.36-.06.83-.93 1.2-1 2.02-.05.78.34 1.24.74 1.62\"/></g></svg>",
    "examples": [
     [
      "Fish sauce",
      "น้ำปลา"
     ],
     [
      "Chilli paste",
      "น้ำพริก"
     ],
     [
      "Soy sauce",
      "ซีอิ๊ว"
     ],
     [
      "Curry paste",
      "เครื่องแกง"
     ],
     [
      "Seasoning powder",
      "ผงปรุงรส"
     ],
     [
      "Dressings",
      "น้ำสลัด"
     ]
    ]
   },
   {
    "key": "beverage_dairy_products",
    "label": "Beverage & Dairy Products",
    "th": "เครื่องดื่มและผลิตภัณฑ์นม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 2h8\"/><path d=\"M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2\"/><path d=\"M7 15a6.472 6.472 0 0 1 5 0 6.47 6.47 0 0 0 5 0\"/></g></svg>",
    "examples": [
     [
      "Bottled drinks",
      "เครื่องดื่มบรรจุขวด"
     ],
     [
      "Juices",
      "น้ำผลไม้"
     ],
     [
      "Dairy products",
      "ผลิตภัณฑ์นม"
     ],
     [
      "Plant-based milk",
      "นมจากพืช"
     ],
     [
      "Energy drinks",
      "เครื่องดื่มชูกำลัง"
     ],
     [
      "Drinking water",
      "น้ำดื่ม"
     ]
    ]
   },
   {
    "key": "canned_dried_foods",
    "label": "Canned & Dried Foods",
    "th": "อาหารกระป๋องและอาหารแห้ง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><path d=\"M3.29 7 12 12l8.71-5\"/><path d=\"m7.5 4.27 9 5.15\"/></g></svg>",
    "examples": [
     [
      "Canned fruit",
      "ผลไม้กระป๋อง"
     ],
     [
      "Canned seafood",
      "อาหารทะเลกระป๋อง"
     ],
     [
      "Dried fruit",
      "ผลไม้อบแห้ง"
     ],
     [
      "Instant noodles",
      "บะหมี่กึ่งสำเร็จรูป"
     ],
     [
      "Dried seafood",
      "อาหารทะเลแห้ง"
     ],
     [
      "Pickles",
      "ของดอง"
     ]
    ]
   }
  ],
  "who": [
   [
    "Supermarkets",
    "ซูเปอร์มาร์เก็ต"
   ],
   [
    "Restaurants",
    "ร้านอาหาร"
   ],
   [
    "Food service",
    "บริการอาหาร"
   ],
   [
    "Exporters",
    "ผู้ส่งออก"
   ]
  ]
 },
 "logistics": {
  "kinds": [
   {
    "key": "trucking_road_freight",
    "label": "Trucking & Road Freight",
    "th": "การขนส่งทางบก",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2\"/><path d=\"M15 18H9\"/><path d=\"M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14\"/><circle cx=\"17\" cy=\"18\" r=\"2\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/></g></svg>",
    "examples": [
     [
      "Full truckload",
      "ขนส่งเต็มคันรถ"
     ],
     [
      "Less-than-truckload",
      "ขนส่งไม่เต็มคันรถ"
     ],
     [
      "Cross-border trucking",
      "ขนส่งทางรถข้ามพรมแดน"
     ],
     [
      "Container haulage",
      "ขนส่งตู้คอนเทนเนอร์"
     ],
     [
      "Heavy cargo",
      "ขนส่งสินค้าน้ำหนักมาก"
     ],
     [
      "Fleet services",
      "บริการจัดการรถฟลีท"
     ]
    ]
   },
   {
    "key": "warehousing_storage",
    "label": "Warehousing & Storage",
    "th": "คลังสินค้า",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11\"/><path d=\"M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35a2 2 0 0 1 1.26-1.86l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z\"/><path d=\"M6 13h12\"/><path d=\"M6 17h12\"/></g></svg>",
    "examples": [
     [
      "Warehousing",
      "บริการคลังสินค้า"
     ],
     [
      "Fulfilment",
      "บริการจัดการและจัดส่งสินค้า"
     ],
     [
      "Bonded warehouse",
      "คลังสินค้าทัณฑ์บน"
     ],
     [
      "Inventory management",
      "บริหารสินค้าคงคลัง"
     ],
     [
      "Pick & pack",
      "บริการหยิบและแพ็กสินค้า"
     ],
     [
      "Distribution centre",
      "ศูนย์กระจายสินค้า"
     ]
    ]
   },
   {
    "key": "freight_forwarding_customs",
    "label": "Freight Forwarding & Customs",
    "th": "ตัวแทนขนส่งและศุลกากร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 10.189V14\"/><path d=\"M12 2v3\"/><path d=\"M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6\"/><path d=\"M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76\"/><path d=\"M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1\"/></g></svg>",
    "examples": [
     [
      "Sea freight",
      "ขนส่งทางเรือ"
     ],
     [
      "Air freight",
      "ขนส่งสินค้าทางอากาศ"
     ],
     [
      "Customs clearance",
      "พิธีการศุลกากร"
     ],
     [
      "Project cargo",
      "ขนส่งสินค้าสำหรับโครงการ"
     ],
     [
      "Import & export",
      "นำเข้าและส่งออก"
     ],
     [
      "Consolidation",
      "บริการรวมสินค้า"
     ]
    ]
   },
   {
    "key": "courier_last_mile_delivery",
    "label": "Courier & Last-Mile Delivery",
    "th": "บริการพัสดุและขนส่งถึงปลายทาง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/><path d=\"M12 22V12\"/><path d=\"M3.29 7 12 12l8.71-5\"/><path d=\"m7.5 4.27 9 5.15\"/></g></svg>",
    "examples": [
     [
      "Parcel delivery",
      "บริการส่งพัสดุ"
     ],
     [
      "Same-day delivery",
      "จัดส่งภายในวันเดียว"
     ],
     [
      "E-commerce delivery",
      "ขนส่งสินค้าอีคอมเมิร์ซ"
     ],
     [
      "Cash on delivery",
      "เก็บเงินปลายทาง"
     ],
     [
      "Motorbike courier",
      "บริการส่งของด้วยมอเตอร์ไซค์"
     ],
     [
      "Returns handling",
      "บริการจัดการสินค้าคืน"
     ]
    ]
   },
   {
    "key": "cold_chain",
    "label": "Cold Chain",
    "th": "ขนส่งและจัดเก็บแบบควบคุมอุณหภูมิ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m10 20-1.25-2.5L6 18\"/><path d=\"M10 4 8.75 6.5 6 6\"/><path d=\"m14 20 1.25-2.5L18 18\"/><path d=\"m14 4 1.25 2.5L18 6\"/><path d=\"m17 21-3-6h-4\"/><path d=\"m17 3-3 6 1.5 3\"/><path d=\"M2 12h6.5L10 9\"/><path d=\"m20 10-1.5 2 1.5 2\"/><path d=\"M22 12h-6.5L14 15\"/><path d=\"m4 10 1.5 2L4 14\"/><path d=\"m7 21 3-6-1.5-3\"/><path d=\"m7 3 3 6h4\"/></g></svg>",
    "examples": [
     [
      "Cold storage",
      "ห้องเย็น"
     ],
     [
      "Refrigerated trucks",
      "รถห้องเย็น"
     ],
     [
      "Frozen logistics",
      "โลจิสติกส์สินค้าแช่แข็ง"
     ],
     [
      "Pharma cold chain",
      "ระบบขนส่งและจัดเก็บยาแบบควบคุมอุณหภูมิ"
     ],
     [
      "Temperature monitoring",
      "ตรวจวัดอุณหภูมิ"
     ],
     [
      "Food logistics",
      "โลจิสติกส์อาหาร"
     ]
    ]
   },
   {
    "key": "passenger_transport",
    "label": "Passenger Transport",
    "th": "ขนส่งผู้โดยสาร",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 6v6\"/><path d=\"M15 6v6\"/><path d=\"M2 12h19.6\"/><path d=\"M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3\"/><circle cx=\"7\" cy=\"18\" r=\"2\"/><path d=\"M9 18h5\"/><circle cx=\"16\" cy=\"18\" r=\"2\"/></g></svg>",
    "examples": [
     [
      "Bus services",
      "บริการรถโดยสาร"
     ],
     [
      "Van services",
      "บริการรถตู้"
     ],
     [
      "Airport transfers",
      "บริการรับส่งสนามบิน"
     ],
     [
      "Tour transport",
      "รถรับส่งนักท่องเที่ยว"
     ],
     [
      "Staff shuttles",
      "รถรับส่งพนักงาน"
     ],
     [
      "Charter services",
      "บริการเช่าเหมา"
     ]
    ]
   }
  ],
  "who": [
   [
    "Importers & exporters",
    "ผู้นำเข้าและส่งออก"
   ],
   [
    "E-commerce sellers",
    "ผู้ขายอีคอมเมิร์ซ"
   ],
   [
    "Manufacturers",
    "ผู้ผลิต"
   ],
   [
    "Retailers",
    "ร้านค้าปลีก"
   ]
  ]
 },
 "healthcare": {
  "kinds": [
   {
    "key": "hospitals",
    "label": "Hospitals",
    "th": "โรงพยาบาล",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 6v4\"/><path d=\"M14 14h-4\"/><path d=\"M14 18h-4\"/><path d=\"M14 8h-4\"/><path d=\"M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2\"/><path d=\"M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18\"/></g></svg>",
    "examples": [
     [
      "Private hospital",
      "โรงพยาบาลเอกชน"
     ],
     [
      "Outpatient care",
      "บริการผู้ป่วยนอก"
     ],
     [
      "Surgery",
      "ศัลยกรรม"
     ],
     [
      "Medical tourism",
      "ท่องเที่ยวเชิงการแพทย์"
     ],
     [
      "Health check-ups",
      "ตรวจสุขภาพ"
     ],
     [
      "Emergency care",
      "บริการดูแลฉุกเฉิน"
     ]
    ]
   },
   {
    "key": "medical_clinics",
    "label": "Medical Clinics",
    "th": "คลินิกเวชกรรม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11 2v2\"/><path d=\"M5 2v2\"/><path d=\"M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1\"/><path d=\"M8 15a6 6 0 0 0 12 0v-3\"/><circle cx=\"20\" cy=\"10\" r=\"2\"/></g></svg>",
    "examples": [
     [
      "General practice",
      "เวชปฏิบัติทั่วไป"
     ],
     [
      "Specialist clinic",
      "คลินิกเฉพาะทาง"
     ],
     [
      "Health check-ups",
      "ตรวจสุขภาพ"
     ],
     [
      "Physiotherapy",
      "กายภาพบำบัด"
     ],
     [
      "Lab tests",
      "ตรวจทางห้องปฏิบัติการ"
     ],
     [
      "Vaccinations",
      "ฉีดวัคซีน"
     ]
    ]
   },
   {
    "key": "elderly_home_care",
    "label": "Elderly & Home Care",
    "th": "ดูแลผู้สูงอายุและโฮมแคร์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z\"/><path d=\"M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66\"/><path d=\"m18 15-2-2\"/><path d=\"m15 18-2-2\"/></g></svg>",
    "examples": [
     [
      "Nursing home",
      "สถานดูแลผู้สูงอายุ"
     ],
     [
      "Home nursing",
      "บริการพยาบาลที่บ้าน"
     ],
     [
      "Elderly day care",
      "ดูแลผู้สูงอายุตอนกลางวัน"
     ],
     [
      "Rehabilitation",
      "การฟื้นฟูสมรรถภาพ"
     ],
     [
      "Caregivers",
      "ผู้ดูแล"
     ],
     [
      "Assisted living",
      "ที่พักพร้อมบริการดูแล"
     ]
    ]
   },
   {
    "key": "dental_clinics",
    "label": "Dental Clinics",
    "th": "คลินิกทันตกรรม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 3c-2.5 0-4 2-4 4.5 0 2 1 3.5 1.5 5.5.5 2 .5 4 1 6 .4 1.6 1 2 1.6 2 .8 0 1.2-.8 1.5-2.2.3-1.6.6-3.3 2.4-3.3s2.1 1.7 2.4 3.3c.3 1.4.7 2.2 1.5 2.2.6 0 1.2-.4 1.6-2 .5-2 .5-4 1-6 .5-2 1.5-3.5 1.5-5.5C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3Z\"/></g></svg>",
    "examples": [
     [
      "General dentistry",
      "ทันตกรรมทั่วไป"
     ],
     [
      "Orthodontics",
      "จัดฟัน"
     ],
     [
      "Dental implants",
      "รากฟันเทียม"
     ],
     [
      "Cosmetic dentistry",
      "ทันตกรรมความงาม"
     ],
     [
      "Teeth whitening",
      "ฟอกสีฟัน"
     ],
     [
      "Kids dentistry",
      "ทันตกรรมเด็ก"
     ]
    ]
   },
   {
    "key": "beauty_aesthetic_clinics",
    "label": "Beauty & Aesthetic Clinics",
    "th": "คลินิกความงาม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z\"/><path d=\"M20 3v4\"/><path d=\"M22 5h-4\"/><path d=\"M4 17v2\"/><path d=\"M5 18H3\"/></g></svg>",
    "examples": [
     [
      "Aesthetic treatments",
      "บริการเสริมความงาม"
     ],
     [
      "Laser treatments",
      "ทรีตเมนต์เลเซอร์"
     ],
     [
      "Skin care",
      "ผลิตภัณฑ์ดูแลผิว"
     ],
     [
      "Hair removal",
      "กำจัดขน"
     ],
     [
      "Fillers",
      "ฟิลเลอร์"
     ],
     [
      "Slimming",
      "ลดน้ำหนัก"
     ]
    ]
   },
   {
    "key": "pharmacies",
    "label": "Pharmacies",
    "th": "ร้านขายยา",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z\"/><path d=\"m8.5 8.5 7 7\"/></g></svg>",
    "examples": [
     [
      "Pharmacy",
      "ร้านขายยา"
     ],
     [
      "Prescription drugs",
      "ยาตามใบสั่งแพทย์"
     ],
     [
      "Health products",
      "ผลิตภัณฑ์สุขภาพ"
     ],
     [
      "Vitamins",
      "วิตามิน"
     ],
     [
      "Medical supplies",
      "เวชภัณฑ์"
     ],
     [
      "Pharmacy chain",
      "เชนร้านขายยา"
     ]
    ]
   },
   {
    "key": "pet_care_veterinary_clinics",
    "label": "Pet Care & Veterinary Clinics",
    "th": "ดูแลสัตว์เลี้ยงและคลินิกสัตว์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><g transform=\"translate(5 17) scale(1.12)\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"1.6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M11.25 16.25h1.5L12 17z\"/><path d=\"M16 14v.5\"/><path d=\"M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444a11.702 11.702 0 0 0-.493-3.309\"/><path d=\"M8 14v.5\"/><path d=\"M8.5 8.5c-.384 1.05-1.083 2.028-2.344 2.5-1.931.722-3.576-.297-3.656-1-.113-.994 1.177-6.53 4-7 1.923-.321 3.651.845 3.651 2.235A7.497 7.497 0 0 1 14 5.277c0-1.39 1.844-2.598 3.767-2.277 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5\"/><circle cx=\"8.6\" cy=\"14.2\" r=\"0.95\" fill=\"#1E3A5F\" stroke=\"none\"/><circle cx=\"15.4\" cy=\"14.2\" r=\"0.95\" fill=\"#1E3A5F\" stroke=\"none\"/><path d=\"M11.1 16.4h1.8L12 17.3z\" fill=\"#1E3A5F\"/></g><g transform=\"translate(32 21) scale(1)\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z\"/><path d=\"M8 14v.5\"/><path d=\"M16 14v.5\"/><path d=\"M11.25 16.25h1.5L12 17l-.75-.75Z\"/></g></svg>",
    "examples": [
     [
      "Veterinary clinic",
      "คลินิกสัตวแพทย์"
     ],
     [
      "Pet hospital",
      "โรงพยาบาลสัตว์"
     ],
     [
      "Grooming",
      "บริการกรูมมิ่ง"
     ],
     [
      "Pet boarding",
      "บริการรับฝากสัตว์เลี้ยง"
     ],
     [
      "Pet vaccinations",
      "วัคซีนสัตว์เลี้ยง"
     ],
     [
      "Pet supplies",
      "อุปกรณ์สัตว์เลี้ยง"
     ]
    ]
   }
  ],
  "who": [
   [
    "Patients",
    "ผู้ป่วย"
   ],
   [
    "Medical tourists",
    "นักท่องเที่ยวเชิงการแพทย์"
   ],
   [
    "Elderly people",
    "ผู้สูงอายุ"
   ],
   [
    "Insurers",
    "บริษัทประกันภัย"
   ]
  ]
 },
 "real_estate": {
  "kinds": [
   {
    "key": "housing_development",
    "label": "Housing Development",
    "th": "พัฒนาโครงการที่อยู่อาศัย",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/></g></svg>",
    "examples": [
     [
      "Housing estates",
      "โครงการหมู่บ้านจัดสรร"
     ],
     [
      "Townhouses",
      "ทาวน์เฮาส์"
     ],
     [
      "Detached houses",
      "บ้านเดี่ยว"
     ],
     [
      "Land development",
      "พัฒนาที่ดิน"
     ],
     [
      "Affordable housing",
      "ที่อยู่อาศัยราคาย่อมเยา"
     ],
     [
      "Luxury homes",
      "บ้านหรู"
     ]
    ]
   },
   {
    "key": "condominiums",
    "label": "Condominiums",
    "th": "คอนโดมิเนียม",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z\"/><path d=\"M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2\"/><path d=\"M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2\"/><path d=\"M10 6h4\"/><path d=\"M10 10h4\"/><path d=\"M10 14h4\"/><path d=\"M10 18h4\"/></g></svg>",
    "examples": [
     [
      "Condominium projects",
      "โครงการคอนโดมิเนียม"
     ],
     [
      "City condos",
      "คอนโดในเมือง"
     ],
     [
      "Resort condos",
      "คอนโดรีสอร์ต"
     ],
     [
      "Low-rise condos",
      "คอนโดโลว์ไรส์"
     ],
     [
      "Serviced residences",
      "เซอร์วิสเรสซิเดนซ์"
     ],
     [
      "Condo sales",
      "ขายคอนโด"
     ]
    ]
   },
   {
    "key": "offices_commercial_buildings",
    "label": "Offices & Commercial Buildings",
    "th": "สำนักงานและอาคารธุรกิจ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\" ry=\"2\"/><path d=\"M9 22v-4h6v4\"/><path d=\"M8 6h.01\"/><path d=\"M16 6h.01\"/><path d=\"M12 6h.01\"/><path d=\"M12 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M16 10h.01\"/><path d=\"M16 14h.01\"/><path d=\"M8 10h.01\"/><path d=\"M8 14h.01\"/></g></svg>",
    "examples": [
     [
      "Office buildings",
      "อาคารสำนักงาน"
     ],
     [
      "Shopping malls",
      "ห้างสรรพสินค้า"
     ],
     [
      "Community malls",
      "คอมมูนิตี้มอลล์"
     ],
     [
      "Retail space",
      "พื้นที่ค้าปลีก"
     ],
     [
      "Mixed-use",
      "โครงการมิกซ์ยูส"
     ],
     [
      "Co-working",
      "โคเวิร์กกิ้งสเปซ"
     ]
    ]
   },
   {
    "key": "industrial_estates_warehouses",
    "label": "Industrial Estates & Warehouses",
    "th": "นิคมอุตสาหกรรมและคลังสินค้า",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11\"/><path d=\"M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35a2 2 0 0 1 1.26-1.86l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z\"/><path d=\"M6 13h12\"/><path d=\"M6 17h12\"/></g></svg>",
    "examples": [
     [
      "Industrial estate",
      "นิคมอุตสาหกรรม"
     ],
     [
      "Factory buildings",
      "อาคารโรงงาน"
     ],
     [
      "Warehouses for rent",
      "โกดังให้เช่า"
     ],
     [
      "Logistics parks",
      "สวนอุตสาหกรรมโลจิสติกส์"
     ],
     [
      "Industrial land",
      "ที่ดินอุตสาหกรรม"
     ],
     [
      "Built-to-suit",
      "ก่อสร้างตามความต้องการผู้เช่า"
     ]
    ]
   },
   {
    "key": "property_rental_management",
    "label": "Property Rental & Management",
    "th": "ให้เช่าและบริหารอสังหาริมทรัพย์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\"/></g></svg>",
    "examples": [
     [
      "Property management",
      "บริหารอสังหาริมทรัพย์"
     ],
     [
      "Apartment rental",
      "อพาร์ตเมนต์ให้เช่า"
     ],
     [
      "Commercial leasing",
      "ให้เช่าพื้นที่เชิงพาณิชย์"
     ],
     [
      "Building maintenance",
      "บำรุงรักษาอาคาร"
     ],
     [
      "Juristic person management",
      "บริหารนิติบุคคล"
     ],
     [
      "Short-term rental",
      "เช่าระยะสั้น"
     ]
    ]
   },
   {
    "key": "real_estate_agency",
    "label": "Real Estate Agency",
    "th": "นายหน้าอสังหาฯ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m11 17 2 2a1 1 0 1 0 3-3\"/><path d=\"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4\"/><path d=\"m21 3 1 11h-2\"/><path d=\"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3\"/><path d=\"M3 4h8\"/></g></svg>",
    "examples": [
     [
      "Property sales",
      "ขายอสังหาริมทรัพย์"
     ],
     [
      "Rentals",
      "บริการให้เช่า"
     ],
     [
      "Valuation",
      "ประเมินมูลค่า"
     ],
     [
      "Investment advisory",
      "ที่ปรึกษาการลงทุน"
     ],
     [
      "Land brokerage",
      "นายหน้าซื้อขายที่ดิน"
     ],
     [
      "Property marketing",
      "การตลาดอสังหาริมทรัพย์"
     ]
    ]
   }
  ],
  "who": [
   [
    "Home buyers",
    "ผู้ซื้อบ้าน"
   ],
   [
    "Investors",
    "นักลงทุน"
   ],
   [
    "Tenants",
    "ผู้เช่า"
   ],
   [
    "Foreign buyers",
    "ผู้ซื้อต่างชาติ"
   ]
  ]
 },
 "education": {
  "kinds": [
   {
    "key": "international_private_schools",
    "label": "International & Private Schools",
    "th": "โรงเรียนเอกชนและนานาชาติ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 22v-4a2 2 0 1 0-4 0v4\"/><path d=\"m18 10 3.447 1.724a1 1 0 0 1 .553.894V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7.382a1 1 0 0 1 .553-.894L6 10\"/><path d=\"M18 5v17\"/><path d=\"m4 6 7.106-3.553a2 2 0 0 1 1.788 0L20 6\"/><path d=\"M6 5v17\"/><circle cx=\"12\" cy=\"9\" r=\"2\"/></g></svg>",
    "examples": [
     [
      "International school",
      "โรงเรียนนานาชาติ"
     ],
     [
      "Bilingual school",
      "โรงเรียนสองภาษา"
     ],
     [
      "Primary school",
      "โรงเรียนประถมศึกษา"
     ],
     [
      "Secondary school",
      "โรงเรียนมัธยม"
     ],
     [
      "Boarding school",
      "โรงเรียนประจำ"
     ],
     [
      "IB programme",
      "หลักสูตร IB"
     ]
    ]
   },
   {
    "key": "kindergartens_nurseries",
    "label": "Kindergartens & Nurseries",
    "th": "อนุบาลและเนิร์สเซอรี",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 12h.01\"/><path d=\"M15 12h.01\"/><path d=\"M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5\"/><path d=\"M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1\"/></g></svg>",
    "examples": [
     [
      "Kindergarten",
      "โรงเรียนอนุบาล"
     ],
     [
      "Nursery",
      "สถานรับเลี้ยงเด็ก"
     ],
     [
      "Day care",
      "บริการดูแลเด็กช่วงกลางวัน"
     ],
     [
      "Preschool",
      "โรงเรียนอนุบาล"
     ],
     [
      "Playgroups",
      "กลุ่มกิจกรรมเด็กเล็ก"
     ],
     [
      "Early learning",
      "การเรียนรู้ปฐมวัย"
     ]
    ]
   },
   {
    "key": "tutoring_language_schools",
    "label": "Tutoring & Language Schools",
    "th": "กวดวิชาและสอนภาษา",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 7v14\"/><path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\"/></g></svg>",
    "examples": [
     [
      "Tutoring",
      "สอนพิเศษ"
     ],
     [
      "English courses",
      "คอร์สภาษาอังกฤษ"
     ],
     [
      "Chinese courses",
      "คอร์สภาษาจีน"
     ],
     [
      "Exam preparation",
      "ติวสอบ"
     ],
     [
      "Language school",
      "โรงเรียนสอนภาษา"
     ],
     [
      "After-school classes",
      "เรียนพิเศษหลังเลิกเรียน"
     ]
    ]
   },
   {
    "key": "professional_training",
    "label": "Professional Training",
    "th": "อบรมและพัฒนาทักษะ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 3h20\"/><path d=\"M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3\"/><path d=\"m7 21 5-5 5 5\"/><path d=\"M8 11l3-3 2 2 3-3\"/></g></svg>",
    "examples": [
     [
      "Corporate training",
      "ฝึกอบรมองค์กร"
     ],
     [
      "Certification courses",
      "หลักสูตรพร้อมใบรับรอง"
     ],
     [
      "Skills training",
      "ฝึกอบรมทักษะ"
     ],
     [
      "Vocational courses",
      "หลักสูตรวิชาชีพ"
     ],
     [
      "Leadership programmes",
      "หลักสูตรภาวะผู้นำ"
     ],
     [
      "Workshops",
      "เวิร์กช็อป"
     ]
    ]
   },
   {
    "key": "online_learning",
    "label": "Online Learning",
    "th": "การเรียนออนไลน์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect width=\"18\" height=\"12\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M2 20h20\"/></g></svg>",
    "examples": [
     [
      "Online courses",
      "คอร์สออนไลน์"
     ],
     [
      "E-learning platform",
      "แพลตฟอร์มการเรียนออนไลน์"
     ],
     [
      "Live online classes",
      "เรียนออนไลน์สด"
     ],
     [
      "Course content",
      "เนื้อหาหลักสูตร"
     ],
     [
      "Learning app",
      "แอปการเรียนรู้"
     ],
     [
      "Virtual classrooms",
      "ห้องเรียนเสมือน"
     ]
    ]
   },
   {
    "key": "study_abroad_student_placement",
    "label": "Study Abroad & Student Placement Services",
    "th": "บริการศึกษาต่อต่างประเทศ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\"/></g></svg>",
    "examples": [
     [
      "Study abroad",
      "เรียนต่อต่างประเทศ"
     ],
     [
      "University placement",
      "บริการสมัครเข้ามหาวิทยาลัย"
     ],
     [
      "Visa services",
      "บริการวีซ่า"
     ],
     [
      "Student counselling",
      "ให้คำปรึกษานักเรียน"
     ],
     [
      "Language camps",
      "ค่ายภาษา"
     ],
     [
      "Exchange programmes",
      "โครงการแลกเปลี่ยน"
     ]
    ]
   }
  ],
  "who": [
   [
    "Students",
    "นักเรียนและนักศึกษา"
   ],
   [
    "Parents",
    "ผู้ปกครอง"
   ],
   [
    "Working adults",
    "คนวัยทำงาน"
   ],
   [
    "Corporates",
    "องค์กรธุรกิจ"
   ]
  ]
 },
 "automotive": {
  "kinds": [
   {
    "key": "vehicle_manufacturing_assembly",
    "label": "Vehicle Manufacturing & Assembly",
    "th": "ผลิตและประกอบยานยนต์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z\"/><path d=\"M17 18h1\"/><path d=\"M12 18h1\"/><path d=\"M7 18h1\"/></g></svg>",
    "examples": [
     [
      "Vehicle assembly",
      "ประกอบยานยนต์"
     ],
     [
      "Commercial vehicles",
      "รถยนต์เพื่อการพาณิชย์"
     ],
     [
      "Motorcycles",
      "รถมอเตอร์ไซค์"
     ],
     [
      "EV assembly",
      "ประกอบรถ EV"
     ],
     [
      "Truck bodies",
      "ตัวถังรถบรรทุก"
     ],
     [
      "Custom vehicles",
      "รถสั่งทำ"
     ]
    ]
   },
   {
    "key": "automotive_parts_components",
    "label": "Automotive Parts & Components",
    "th": "ชิ้นส่วนยานยนต์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"27\" cy=\"33\" r=\"11\" fill=\"#93C5FD\" stroke=\"#1E3A5F\" stroke-width=\"2.4\"/><circle cx=\"27\" cy=\"33\" r=\"4\" fill=\"#fff\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><g stroke=\"#1E3A5F\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M27 17v4\"/><path d=\"M27 45v4\"/><path d=\"M11 33h4\"/><path d=\"M39 33h4\"/><path d=\"m15.7 21.7 2.8 2.8\"/><path d=\"m35.5 41.5 2.8 2.8\"/><path d=\"m15.7 44.3 2.8-2.8\"/><path d=\"m35.5 24.5 2.8-2.8\"/></g><circle cx=\"45\" cy=\"22\" r=\"6\" fill=\"#F6A823\" stroke=\"#1E3A5F\" stroke-width=\"2.2\"/><circle cx=\"45\" cy=\"22\" r=\"2\" fill=\"#fff\"/></svg>",
    "examples": [
     [
      "Engine parts",
      "อะไหล่เครื่องยนต์"
     ],
     [
      "Brake systems",
      "ระบบเบรก"
     ],
     [
      "Body parts",
      "ชิ้นส่วนตัวถัง"
     ],
     [
      "Electrical parts",
      "อะไหล่ไฟฟ้า"
     ],
     [
      "Rubber parts",
      "ชิ้นส่วนยาง"
     ],
     [
      "Interior parts",
      "ชิ้นส่วนภายใน"
     ]
    ]
   },
   {
    "key": "car_dealerships_vehicle_sales",
    "label": "Car Dealerships & Vehicle Sales",
    "th": "ตัวแทนจำหน่ายรถยนต์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2\"/><circle cx=\"7\" cy=\"17\" r=\"2\"/><path d=\"M9 17h6\"/><circle cx=\"17\" cy=\"17\" r=\"2\"/></g></svg>",
    "examples": [
     [
      "New cars",
      "รถยนต์ใหม่"
     ],
     [
      "Used cars",
      "รถมือสอง"
     ],
     [
      "Car showroom",
      "โชว์รูมรถยนต์"
     ],
     [
      "Motorcycles",
      "รถมอเตอร์ไซค์"
     ],
     [
      "Car financing",
      "สินเชื่อรถยนต์"
     ],
     [
      "Trade-ins",
      "รับเทิร์นสินค้า"
     ]
    ]
   },
   {
    "key": "vehicle_repair_maintenance",
    "label": "Vehicle Repair & Maintenance",
    "th": "ซ่อมบำรุงยานยนต์",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z\"/></g></svg>",
    "examples": [
     [
      "Car service",
      "บริการซ่อมบำรุงรถยนต์"
     ],
     [
      "Body & paint",
      "ซ่อมตัวถังและสี"
     ],
     [
      "Engine repair",
      "ซ่อมเครื่องยนต์"
     ],
     [
      "Car care",
      "คาร์แคร์"
     ],
     [
      "Car air conditioning",
      "แอร์รถยนต์"
     ],
     [
      "Fleet maintenance",
      "บำรุงรักษารถฟลีท"
     ]
    ]
   },
   {
    "key": "vehicle_rental_leasing",
    "label": "Vehicle Rental & Leasing",
    "th": "รถเช่าและลีสซิ่ง",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\"/></g></svg>",
    "examples": [
     [
      "Car rental",
      "รถเช่า"
     ],
     [
      "Long-term leasing",
      "บริการเช่าระยะยาว"
     ],
     [
      "Van rental",
      "เช่ารถตู้"
     ],
     [
      "Chauffeur service",
      "บริการรถพร้อมคนขับ"
     ],
     [
      "Fleet leasing",
      "ให้เช่ารถฟลีท"
     ],
     [
      "Motorbike rental",
      "เช่ารถมอเตอร์ไซค์"
     ]
    ]
   },
   {
    "key": "electric_vehicles_ev_charging",
    "label": "Electric Vehicles & EV Charging",
    "th": "ยานยนต์ไฟฟ้าและสถานีชาร์จ",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#93C5FD\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z\"/><path d=\"m2 22 3-3\"/><path d=\"M7.5 13.5 10 11\"/><path d=\"M10.5 16.5 13 14\"/><path d=\"m18 3-4 4h6l-4 4\"/></g></svg>",
    "examples": [
     [
      "EV charging",
      "ชาร์จรถ EV"
     ],
     [
      "EV sales",
      "จำหน่ายรถ EV"
     ],
     [
      "Charging stations",
      "สถานีชาร์จ"
     ],
     [
      "Home chargers",
      "เครื่องชาร์จสำหรับบ้าน"
     ],
     [
      "Battery swapping",
      "บริการสลับแบตเตอรี่"
     ],
     [
      "EV conversion",
      "ดัดแปลงรถเป็น EV"
     ]
    ]
   },
   {
    "key": "tyres_batteries_lubricants",
    "label": "Tyres, Batteries & Lubricants",
    "th": "ยาง แบตเตอรี่และน้ำมันหล่อลื่น",
    "art": "<svg class=\"art\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><circle cx=\"32\" cy=\"34\" r=\"27\" fill=\"#E8F1FD\"/><circle cx=\"46\" cy=\"20\" r=\"6\" fill=\"#F6A823\"/><g transform=\"translate(15 16) scale(1.42)\" fill=\"none\" stroke=\"#1E3A5F\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"3.5\"/><path d=\"M12 3.5v5\"/><path d=\"M12 15.5v5\"/><path d=\"M3.5 12h5\"/><path d=\"M15.5 12h5\"/></g></svg>",
    "examples": [
     [
      "Tyres",
      "ยางรถยนต์"
     ],
     [
      "Car batteries",
      "แบตเตอรี่รถยนต์"
     ],
     [
      "Engine oil",
      "น้ำมันเครื่อง"
     ],
     [
      "Lubricants",
      "สารหล่อลื่น"
     ],
     [
      "Tyre service",
      "บริการยางรถยนต์"
     ],
     [
      "Wheel alignment",
      "ตั้งศูนย์ล้อ"
     ]
    ]
   }
  ],
  "who": [
   [
    "Car owners",
    "เจ้าของรถยนต์"
   ],
   [
    "Fleet operators",
    "ผู้ประกอบการรถฟลีท"
   ],
   [
    "Car makers",
    "ผู้ผลิตรถยนต์"
   ],
   [
    "Dealers",
    "ตัวแทนจำหน่าย"
   ]
  ]
 }
};
