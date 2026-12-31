/* Teaching text, English and Thai. T(en, th) pairs. */
window.PCR = window.PCR || { scenes: {} };
(function () {
const T = (en, th) => ({ en, th });

PCR.steps = [
{ id: 'bench', part: 0, dur: 0, path: [[0, 0]],
  title: T('The bench', 'โต๊ะปฏิบัติการ'),
  body: T('PCR copies one short piece of DNA until there is enough to see on a gel. Here it answers a farm question: is this chicken a rooster or a hen? Pick a sample, then press Next. Zoom in at any time.',
          'PCR คัดลอก DNA ช่วงสั้น ๆ ช่วงหนึ่งจนมีมากพอที่จะเห็นบนเจล ในที่นี้ใช้ตอบคำถามจากฟาร์มว่าไก่ตัวนี้เป็นเพศผู้หรือเพศเมีย เลือกตัวอย่างแล้วกด ถัดไป และซูมเข้าได้ทุกเมื่อ'),
  deep: T('Roosters are ZZ and hens are ZW. The CHD1 gene sits on both Z and W, but one of its introns has a different length on each. Primers placed in the exons on both sides give a product of 593 bp from Z and 447 bp from W in chicken. CHD1 is only a marker. It does not decide the sex of the bird.',
          'ไก่เพศผู้มีโครโมโซม ZZ เพศเมียมี ZW ยีน CHD1 อยู่ทั้งบน Z และ W แต่อินทรอนหนึ่งของยีนยาวไม่เท่ากันระหว่าง Z กับ W ในไก่ ไพรเมอร์ที่วางบนเอกซอนสองข้างให้ผลผลิต 593 คู่เบสจาก Z และ 447 คู่เบสจาก W ทั้งนี้ CHD1 เป็นเพียงเครื่องหมาย ไม่ได้เป็นตัวกำหนดเพศ') },

{ id: 'mix', part: 0, dur: 30, path: [[0, 0], [.3, 0], [.38, 1], [.6, 1], [.68, 2], [1, 2]],
  title: T('Pipette the master mix', 'เตรียม master mix'),
  body: T('Water, buffer, dNTPs, two primers and Taq polymerase: 48 µL for one reaction. In class, multiply by the number of tubes, mix once, then put 48 µL in each. Zoom in to see each one arrive.',
          'น้ำ บัฟเฟอร์ dNTP ไพรเมอร์สองเส้น และ Taq พอลิเมอเรส รวม 48 ไมโครลิตรต่อหนึ่งปฏิกิริยา ในชั้นเรียนให้คูณด้วยจำนวนหลอด ผสมครั้งเดียว แล้วแบ่งหลอดละ 48 ไมโครลิตร ซูมเข้าไปดูสารแต่ละชนิดได้'),
  deep: T('1 µL of a 10 µM primer is 10 pmol, or about 6 × 10¹² molecules. In 50 µL that is 0.2 µM. Taq cannot work without Mg²⁺. This recipe has no separate MgCl₂, so the Mg²⁺ has to come with the 10x buffer. Check the label of your buffer. Making one master mix for all tubes means every tube differs only in its DNA.',
          'ไพรเมอร์ 10 µM ปริมาตร 1 µL เท่ากับ 10 pmol หรือราว 6 × 10¹² โมเลกุล เมื่ออยู่ใน 50 µL จะเข้มข้น 0.2 µM Taq ทำงานไม่ได้ถ้าไม่มี Mg²⁺ สูตรนี้ไม่ได้เติม MgCl₂ แยก Mg²⁺ จึงต้องมากับบัฟเฟอร์ 10x ให้ตรวจฉลากบัฟเฟอร์ที่ใช้ การเตรียม master mix ครั้งเดียวสำหรับทุกหลอดทำให้แต่ละหลอดต่างกันเฉพาะ DNA') },

{ id: 'dna', part: 0, dur: 11, path: [[0, 0], [.3, 0], [.45, 1], [.64, 1], [.78, 2], [1, 2]],
  title: T('Add the template DNA', 'เติม DNA แม่แบบ'),
  body: T('2 µL of DNA from the feather brings the tube to 50 µL. The DNA pieces are long, and only a tiny part of them is the target we want to copy.',
          'เติม DNA ที่สกัดจากขน 2 ไมโครลิตร ให้ครบ 50 ไมโครลิตร DNA ที่ได้เป็นสายยาว และมีเพียงส่วนเล็ก ๆ ที่เป็นเป้าหมายซึ่งเราต้องการคัดลอก'),
  deep: T('One haploid chicken genome is about 1.05 billion bp and weighs about 1.1 pg. So 2 µL at 25 ng/µL (an example value) holds about 45,000 haploid genomes. In a hen, half of them carry the Z copy of CHD1 and half carry the W copy. The no-DNA control (N) gets water here.',
          'จีโนมไก่หนึ่งชุด (haploid) มีราว 1.05 พันล้านคู่เบส หนักราว 1.1 pg ดังนั้น DNA 25 ng/µL (ค่าตัวอย่าง) 2 µL จะมีจีโนมราว 45,000 ชุด ในไก่เพศเมีย ครึ่งหนึ่งมี CHD1 จาก Z อีกครึ่งหนึ่งมาจาก W ส่วนหลอดควบคุมที่ไม่มี DNA (N) เติมน้ำแทน') },

{ id: 'load', part: 0, dur: 10, path: [[0, 0], [.8, 0], [1, 1]],
  title: T('Load the thermal cycler', 'ใส่หลอดในเครื่อง PCR'),
  body: T('The tube goes into the metal block and the heated lid closes. From here, the machine only does one thing: it changes the temperature on a schedule.',
          'วางหลอดลงในบล็อกโลหะแล้วปิดฝาร้อน จากนี้เครื่องทำหน้าที่เพียงอย่างเดียว คือเปลี่ยนอุณหภูมิตามเวลาที่ตั้งไว้'),
  deep: T('The lid is kept hotter than the block (often about 105 °C) so water does not evaporate and condense under the cap. If that happened, the salts and Mg²⁺ in the tube would become more concentrated. The thin tube wall lets heat pass quickly.',
          'ฝาร้อนกว่าบล็อก (มักราว 105 °C) เพื่อไม่ให้น้ำระเหยไปเกาะใต้ฝาหลอด ถ้าน้ำระเหย เกลือและ Mg²⁺ ในหลอดจะเข้มข้นขึ้น ผนังหลอดบางช่วยให้ความร้อนผ่านได้เร็ว') },

{ id: 'den', part: 1, dur: 17, path: [[0, 0], [.08, 0], [.2, 1], [.27, 1], [.38, 2], [.46, 2], [.58, 3], [1, 3]],
  title: T('Denature at 94 °C', 'แยกสายที่ 94 °C'),
  body: T('Heat breaks the hydrogen bonds between the bases, and the two strands come apart. The backbone of each strand stays whole. The first time takes 4 minutes, then 30 seconds in every cycle.',
          'ความร้อนทำลายพันธะไฮโดรเจนระหว่างเบส สาย DNA สองสายจึงแยกจากกัน แต่แกนน้ำตาล-ฟอสเฟตของแต่ละสายยังไม่ขาด ครั้งแรกใช้ 4 นาที จากนั้นรอบละ 30 วินาที'),
  deep: T('Heat also disrupts base stacking, which gives most of the stability of the helix. GC-rich parts hold on longer than AT-rich parts. Taq comes from Thermus aquaticus, a hot-spring bacterium, so it survives this step. An ordinary polymerase would be destroyed and need to be added again in every cycle.',
          'ความร้อนยังรบกวนการเรียงซ้อนของเบส (base stacking) ซึ่งเป็นแรงหลักที่ทำให้เกลียวคู่เสถียร บริเวณที่มี GC มากแยกช้ากว่าบริเวณที่มี AT มาก Taq มาจาก Thermus aquaticus แบคทีเรียในน้ำพุร้อน จึงทนขั้นนี้ได้ พอลิเมอเรสทั่วไปจะเสียสภาพและต้องเติมใหม่ทุกรอบ') },

{ id: 'ann', part: 1, dur: 17, path: [[0, 3], [.3, 3], [.44, 4], [1, 4]],
  title: T('Anneal at 57 °C', 'ไพรเมอร์จับที่ 57 °C'),
  body: T('As the tube cools, each primer finds its matching sequence and pairs with it. One primer binds each strand, with the 3′ ends pointing toward each other. They mark where copying starts.',
          'เมื่ออุณหภูมิลดลง ไพรเมอร์แต่ละเส้นจะจับกับลำดับเบสคู่สมของตัวเอง ไพรเมอร์หนึ่งเส้นต่อหนึ่งสาย โดยปลาย 3′ หันเข้าหากัน เป็นจุดเริ่มต้นของการคัดลอก'),
  deep: T('This is a touchdown programme: 57 °C in cycle 1, 1 °C lower in each cycle to 52 °C, then 50 °C for 30 cycles. The strict early cycles favour the correct site. In the chicken reference genome, primer 2550F matches W perfectly but has 2 mismatches on Z (bases 2 and 16 from the 5′ end). Neither is at the 3′ end, so Taq can still extend it. Primers win over the two long strands re-pairing because there are vastly more of them.',
          'โปรแกรมนี้เป็นแบบ touchdown คือ 57 °C ในรอบแรก ลดลงรอบละ 1 °C จนถึง 52 °C แล้วใช้ 50 °C อีก 30 รอบ รอบแรก ๆ ที่อุณหภูมิสูงช่วยให้จับถูกตำแหน่ง ในจีโนมอ้างอิงของไก่ ไพรเมอร์ 2550F ตรงกับ W ทุกเบส แต่ไม่ตรงกับ Z 2 ตำแหน่ง (เบสที่ 2 และ 16 จากปลาย 5′) ทั้งสองตำแหน่งไม่ได้อยู่ที่ปลาย 3′ Taq จึงยังต่อสายได้ ไพรเมอร์จับได้ก่อนที่สายยาวสองสายจะกลับมาจับกันเอง เพราะมีจำนวนมากกว่ามหาศาล') },

{ id: 'ext', part: 1, dur: 30, path: [[0, 4], [.62, 4], [.74, 3], [1, 3]],
  title: T('Extend at 72 °C', 'ต่อสายที่ 72 °C'),
  body: T('Taq polymerase holds the 3′ end of the primer and adds one matching nucleotide at a time: A with T, G with C. The new strand always grows from 5′ to 3′.',
          'Taq พอลิเมอเรสจับที่ปลาย 3′ ของไพรเมอร์ แล้วเติมนิวคลีโอไทด์ที่เข้าคู่กันทีละตัว A คู่กับ T และ G คู่กับ C สายใหม่ยาวขึ้นจาก 5′ ไป 3′ เสมอ'),
  deep: T('Two Mg²⁺ ions help the 3′-OH attack the first phosphate of the dNTP. Pyrophosphate (PPi) leaves, which helps drive the reaction. Taq adds about 60 nucleotides per second near 70 °C, so 593 bp needs about 10 seconds. The 45 s step is generous. Taq has no 3′→5′ proofreading, so it makes more errors than enzymes such as Pfu.',
          'Mg²⁺ สองไอออนช่วยให้หมู่ 3′-OH เข้าทำปฏิกิริยากับฟอสเฟตตัวแรกของ dNTP แล้วปล่อยไพโรฟอสเฟต (PPi) ออกมา ซึ่งช่วยให้ปฏิกิริยาเดินหน้า Taq เติมได้ราว 60 นิวคลีโอไทด์ต่อวินาทีที่ราว 70 °C ดังนั้น 593 คู่เบสใช้เวลาราว 10 วินาที เวลา 45 วินาทีจึงเหลือเฟือ Taq ไม่มีการตรวจแก้แบบ 3′→5′ จึงผิดพลาดมากกว่าเอนไซม์อย่าง Pfu') },

{ id: 'c2', part: 1, dur: 17, path: [[0, 3], [1, 3]],
  title: T('Cycle 2: two become four', 'รอบที่ 2: จาก 2 เป็น 4'),
  body: T('The same three temperatures again. Now the strands made in cycle 1 are templates too. Look for strands that begin at one primer and stop at the other.',
          'ใช้สามอุณหภูมิเดิมอีกครั้ง คราวนี้สายที่สร้างในรอบแรกเป็นแม่แบบด้วย สังเกตสายที่เริ่มจากไพรเมอร์หนึ่งและจบที่ไพรเมอร์อีกเส้นหนึ่ง'),
  deep: T('A strand copied from the original DNA has one fixed end, set by its primer, and runs on past the target. When that strand is copied in turn, Taq falls off at its end, so the copy has both ends fixed. The primers become part of every product. That is why a small primer mismatch stops being a problem after the first cycles.',
          'สายที่คัดลอกจาก DNA ตั้งต้นมีปลายแน่นอนเพียงด้านเดียวซึ่งกำหนดโดยไพรเมอร์ และยาวเลยเป้าหมายออกไป เมื่อสายนั้นถูกคัดลอกต่อ Taq จะหลุดที่ปลายสาย สำเนาที่ได้จึงมีปลายแน่นอนทั้งสองด้าน ไพรเมอร์กลายเป็นส่วนหนึ่งของผลผลิตทุกสาย การไม่ตรงกันเล็กน้อยของไพรเมอร์จึงไม่เป็นปัญหาหลังรอบแรก ๆ') },

{ id: 'c3', part: 1, dur: 19, path: [[0, 3], [1, 3]],
  title: T('Cycle 3: exact copies appear', 'รอบที่ 3: ได้ชิ้นที่ยาวพอดี'),
  body: T('Eight double strands now. Two of them (gold) are exactly the target length on both strands. From here on, this short product takes over.',
          'ตอนนี้มี DNA สายคู่ 8 ชิ้น มี 2 ชิ้น (สีทอง) ที่ยาวพอดีเป้าหมายทั้งสองสาย จากนี้ไปชิ้นสั้นนี้จะเพิ่มขึ้นจนเป็นส่วนใหญ่'),
  deep: T('Starting from one double strand, after n perfect cycles there are 2ⁿ molecules, and 2ⁿ − 2n of them are exact-length double strands: 0, 0, 2, 8, 22 for cycles 1 to 5. The longer products only grow in a straight line (2n), so they are soon lost among the exact copies and never show on the gel.',
          'ถ้าเริ่มจาก DNA สายคู่ 1 ชิ้น หลัง n รอบที่สมบูรณ์จะมี 2ⁿ ชิ้น และ 2ⁿ − 2n ชิ้นยาวพอดีเป้าหมาย คือ 0, 0, 2, 8, 22 สำหรับรอบที่ 1 ถึง 5 ส่วนชิ้นที่ยาวกว่าเพิ่มขึ้นแบบเส้นตรง (2n) จึงมีน้อยมากเมื่อเทียบกับชิ้นที่ยาวพอดี และไม่เห็นบนเจล') },

{ id: 'cyc', part: 1, dur: 46, path: [[0, 3], [.41, 3], [.5, 2], [.76, 2], [.84, 1], [.92, 0], [1, 0]],
  title: T('36 cycles', 'ครบ 36 รอบ'),
  body: T('Watch one molecule double: 8, 16, 32, 64. After only 8 cycles it is 256, and there are 28 cycles to go. By the end, the tube holds trillions of copies, enough to see on a gel. That is the whole point of PCR.',
          'ดู DNA หนึ่งโมเลกุลเพิ่มเป็นสองเท่า: 8, 16, 32, 64 ผ่านไปเพียง 8 รอบได้ 256 และยังเหลืออีก 28 รอบ เมื่อจบ ในหลอดมีหลายล้านล้านสำเนา มากพอที่จะเห็นบนเจล นี่คือเป้าหมายของ PCR'),
  deep: T('In this model the tube ends with about 3.7 trillion copies. They weigh only about 2 millionths of a gram, but laid end to end they would reach more than 600 km, farther than Bangkok to Chiang Mai in a straight line. Copies = N₀ × (1 + E)ⁿ, where E is the efficiency (0 to 1). The plateau comes mainly from product building up: Taq gets tied up on finished double strands, and product strands pair with each other before a primer can bind. Primers also run down and Taq loses activity. This is why band brightness after 36 cycles is a poor measure of how much DNA you started with. Taq also tends to add one extra A at each 3′ end, which TA cloning makes use of. The machine ends with 10 minutes at 72 °C to finish incomplete strands, then holds at 4 °C.',
          'ในแบบจำลองนี้ เมื่อจบจะมีราว 3.7 ล้านล้านสำเนา หนักเพียงราว 2 ในล้านส่วนของกรัม แต่ถ้าวางต่อกันจะยาวกว่า 600 กิโลเมตร ไกลกว่าระยะทางตรงจากกรุงเทพฯ ถึงเชียงใหม่ จำนวนสำเนา = N₀ × (1 + E)ⁿ โดย E คือประสิทธิภาพ (0 ถึง 1) กราฟแบนลงเพราะผลผลิตสะสมมากเป็นหลัก Taq ไปจับกับสายคู่ที่สร้างเสร็จแล้ว และสายผลผลิตกลับมาจับกันเองก่อนที่ไพรเมอร์จะจับ อีกทั้งไพรเมอร์ลดลงและ Taq ทำงานได้น้อยลง ความเข้มของแถบหลัง 36 รอบจึงบอกปริมาณ DNA ตั้งต้นได้ไม่ดี นอกจากนี้ Taq มักเติม A เกินมาหนึ่งตัวที่ปลาย 3′ ซึ่งใช้ประโยชน์ในการโคลนแบบ TA เครื่องจบที่ 72 °C นาน 10 นาทีเพื่อต่อสายที่ยังไม่ครบ แล้วค้างไว้ที่ 4 °C') },

{ id: 'gload', part: 2, dur: 17, path: [[0, 0], [.42, 0], [.56, 1], [1, 1]],
  title: T('Load the gel', 'หยอดเจล'),
  body: T('Load in this order: ladder, known male, known female, water control, then your sample. The loading dye is dense, so the sample sinks into the well.',
          'หยอดตามลำดับ: ladder ตัวควบคุมเพศผู้ ตัวควบคุมเพศเมีย น้ำ แล้วจึงเป็นตัวอย่างของคุณ สีย้อมสำหรับหยอดมีความหนาแน่นสูง ตัวอย่างจึงจมลงในหลุม'),
  deep: T('Each control answers one question. M+ and F+ show that the PCR worked and what each pattern looks like in this species. The water lane shows whether a reagent was contaminated. Wells sit at the negative end, because DNA will move away from it.',
          'ตัวควบคุมแต่ละช่องตอบคำถามหนึ่งข้อ M+ และ F+ บอกว่า PCR ได้ผล และรูปแบบแถบของแต่ละเพศในสัตว์ชนิดนี้เป็นอย่างไร ช่องน้ำบอกว่าสารเคมีปนเปื้อนหรือไม่ หลุมอยู่ด้านขั้วลบ เพราะ DNA จะเคลื่อนที่ออกจากขั้วนี้') },

{ id: 'grun', part: 2, dur: 22, path: [[0, 0], [.08, 0], [.18, 1], [.4, 1], [.5, 2], [.72, 2], [.82, 1], [1, 1]],
  title: T('Run the gel', 'รันเจล'),
  body: T('DNA is negatively charged, so it moves toward the positive (red) electrode. Agarose is a mesh. Short pieces slip through faster than long ones.',
          'DNA มีประจุลบ จึงเคลื่อนที่ไปทางขั้วบวก (สีแดง) เจลอะกาโรสมีลักษณะเป็นร่างแห ชิ้นสั้นลอดผ่านได้เร็วกว่าชิ้นยาว'),
  deep: T('Every base pair adds the same charge and nearly the same mass, so in free solution all lengths would move at about the same speed. The mesh is what separates them. Over a useful range, distance falls roughly in a straight line with the logarithm of length. Ethidium bromide slides between base pairs and glows under UV. It binds DNA, so treat it as a mutagen and keep your gloves on.',
          'ทุกคู่เบสเพิ่มประจุเท่ากันและมวลใกล้เคียงกัน ในสารละลายอิสระ DNA ทุกความยาวจึงเคลื่อนที่เร็วใกล้เคียงกัน ร่างแหของเจลคือสิ่งที่แยกขนาด ในช่วงขนาดที่เหมาะสม ระยะทางลดลงเกือบเป็นเส้นตรงกับลอการิทึมของความยาว เอทิเดียมโบรไมด์แทรกระหว่างคู่เบสและเรืองแสงใต้ UV สารนี้จับกับ DNA จึงควรถือว่าเป็นสารก่อกลายพันธุ์และสวมถุงมือตลอดเวลา') },

{ id: 'read', part: 2, dur: 14, path: [[0, 0], [.6, 0], [.78, 1], [1, 1]],
  title: T('Read the bands', 'อ่านแถบ'),
  body: T('One band means only Z: a male (ZZ). Two bands mean Z and W: a female (ZW). Compare your sample with M+ and F+, check that the water lane has no band at 593 or 447 bp, then make your call.',
          'หนึ่งแถบหมายถึงมีเฉพาะ Z คือเพศผู้ (ZZ) สองแถบหมายถึงมี Z และ W คือเพศเมีย (ZW) เทียบตัวอย่างกับ M+ และ F+ ตรวจว่าช่องน้ำไม่มีแถบที่ 593 หรือ 447 คู่เบส แล้วตัดสินผล'),
  deep: T('The camera records brightness only, so the image is grey. The dark patches are shadows of the blue loading dye, not DNA, and can hide a faint band. The faint smear below 100 bp is primer dimer. It can form without DNA and is not contamination. A band of product size in the water lane does mean contamination, and the run cannot be trusted. No band in any lane but the ladder means the PCR failed. One band in the sample is only safe to read as male when F+ shows two, because the W band can be missing or merge with Z. If the sample band is faint, repeat the PCR. Band sizes differ between species: 593 and 447 bp are for chicken.',
          'กล้องบันทึกเฉพาะความสว่าง ภาพจึงเป็นสีเทา รอยมืดคือเงาของสีย้อมสีน้ำเงิน ไม่ใช่ DNA และอาจบังแถบที่จางได้ รอยจางที่ต่ำกว่า 100 คู่เบสคือ primer dimer เกิดได้แม้ไม่มี DNA และไม่ใช่การปนเปื้อน แต่ถ้าช่องน้ำมีแถบที่ขนาดของผลผลิต แสดงว่าปนเปื้อน ผลครั้งนั้นเชื่อถือไม่ได้ ถ้ามีแถบเฉพาะ ladder แสดงว่า PCR ไม่ได้ผล การอ่านหนึ่งแถบว่าเป็นเพศผู้ทำได้ต่อเมื่อ F+ เห็นสองแถบ เพราะแถบ W อาจหายไปหรือซ้อนกับ Z ถ้าแถบของตัวอย่างจาง ให้ทำ PCR ซ้ำ ขนาดแถบต่างกันตามชนิดสัตว์ 593 และ 447 คู่เบสเป็นค่าของไก่') }
];

PCR.parts = [T('Set up', 'เตรียม'), T('Cycle', 'เพิ่มจำนวน'), T('Gel', 'เจล')];
PCR.levels = {
  pcr: [
    { n: T('Bench', 'โต๊ะ'), s: '10 cm', px: 10 },
    { n: T('Tube', 'หลอด'), s: '5 mm', px: 5 },
    { n: T('Liquid', 'ของเหลว'), s: '20 nm', px: 20 },
    { n: T('Target', 'เป้าหมาย'), s: '10 nm', px: 10 },
    { n: T('Bases', 'เบส'), s: '1 nm', px: 10 }],
  gel: [
    { n: T('Bench', 'โต๊ะ'), s: '10 cm', px: 10 },
    { n: T('Gel', 'เจล'), s: '10 mm', px: 10 },
    { n: T('Inside gel', 'ในเจล'), s: '50 nm', px: 50 }]
};

/* labels: [short text, card text or null] */
const L = PCR.labels = {};
const lab = (id, en, th, cen, cth) => { L[id] = { t: T(en, th), c: cen ? T(cen, cth) : null }; };
lab('cycler', 'Thermal cycler', 'เครื่อง PCR', 'A programmable heater. It takes the tubes through 94 °C, about 50 to 57 °C and 72 °C, 36 times.', 'เครื่องให้ความร้อนที่ตั้งโปรแกรมได้ พาหลอดผ่าน 94 °C ราว 50 ถึง 57 °C และ 72 °C รวม 36 รอบ');
lab('lid', 'Heated lid', 'ฝาร้อน', 'Stays hotter than the block so no water condenses under the tube cap.', 'ร้อนกว่าบล็อกเพื่อไม่ให้มีหยดน้ำเกาะใต้ฝาหลอด');
lab('block', 'Heat block', 'บล็อกให้ความร้อน', 'A metal block with 96 wells that heats and cools all tubes together.', 'บล็อกโลหะ 96 หลุม ให้ความร้อนและความเย็นแก่ทุกหลอดพร้อมกัน');
lab('ice', 'Reagents on ice', 'สารเคมีบนน้ำแข็ง', 'Cold slows enzymes and makes primers less likely to start copies at wrong places before the run.', 'ความเย็นทำให้เอนไซม์ทำงานช้า และลดการคัดลอกผิดตำแหน่งก่อนเริ่มรัน');
lab('water', 'ddH₂O, 35 µL', 'ddH₂O 35 µL', 'Pure water (nuclease-free is best) makes up the volume.', 'น้ำบริสุทธิ์ (ควรปลอดนิวคลีเอส) ใช้ปรับปริมาตร');
lab('buffer', '10x PCR buffer, 5 µL', 'บัฟเฟอร์ 10x 5 µL', 'Keeps pH and salt right for Taq. In this recipe it must also bring the Mg²⁺.', 'รักษา pH และเกลือให้เหมาะกับ Taq ในสูตรนี้ต้องมี Mg²⁺ มาด้วย');
lab('dntp', '10x dNTPs, 5 µL', 'dNTP 10x 5 µL', 'dATP, dTTP, dGTP and dCTP: the building blocks and the energy source of the new strands.', 'dATP dTTP dGTP และ dCTP เป็นทั้งวัตถุดิบและแหล่งพลังงานในการสร้างสายใหม่');
lab('primF', 'Primer 2550F, 1 µL', 'ไพรเมอร์ 2550F 1 µL', "5′-GTTACTGATTCGTCTACGAGA-3′", "5′-GTTACTGATTCGTCTACGAGA-3′");
lab('primR', 'Primer 2718R, 1 µL', 'ไพรเมอร์ 2718R 1 µL', "5′-ATTGAAATGATCCAGTGCTTG-3′", "5′-ATTGAAATGATCCAGTGCTTG-3′");
lab('taq', 'Taq polymerase, 1 µL', 'Taq พอลิเมอเรส 1 µL', 'The enzyme that builds the copies. It is stored in glycerol, so it goes in last and is mixed gently.', 'เอนไซม์ที่สร้างสำเนา เก็บในกลีเซอรอล จึงเติมท้ายสุดและผสมเบา ๆ');
lab('dna', 'Template DNA, 2 µL', 'DNA แม่แบบ 2 µL', 'DNA extracted from the feather. The no-DNA control gets water instead.', 'DNA ที่สกัดจากขน หลอดควบคุมเติมน้ำแทน');
lab('pipette', 'Micropipettes', 'ไมโครพิเพต', 'Four sizes: green 0.1 to 2, yellow 2 to 20, orange 20 to 200 and blue 100 to 1000 µL. Pick the smallest one that covers your volume, and use a new tip for every reagent.', 'มีสี่ขนาด: เขียว 0.1 ถึง 2 เหลือง 2 ถึง 20 ส้ม 20 ถึง 200 และน้ำเงิน 100 ถึง 1000 µL เลือกขนาดเล็กที่สุดที่วัดปริมาตรนั้นได้ และเปลี่ยนทิปใหม่ทุกครั้งที่เปลี่ยนสาร');
lab('tbe', '1x TBE buffer', 'บัฟเฟอร์ TBE 1x', 'Carries the current and keeps the pH steady while the gel runs. It is diluted from a 10x stock.', 'นำกระแสไฟฟ้าและรักษา pH ให้คงที่ขณะรันเจล เจือจางจากสต็อก 10x');
lab('pcrtube', 'PCR tube', 'หลอด PCR', 'A 0.2 mL tube with thin walls, so heat passes quickly.', 'หลอด 0.2 mL ผนังบาง ความร้อนผ่านได้เร็ว');
lab('rack', 'Tube rack', 'ที่วางหลอด');
lab('geltank', 'Gel tank', 'ชุดรันเจล', 'The gel sits on the raised platform, covered by 1x TBE buffer, between the black (−) and red (+) electrodes. The lid must be on before the power is.', 'เจลวางบนแท่นยกตรงกลาง จมอยู่ใต้บัฟเฟอร์ TBE 1x ระหว่างขั้วสีดำ (−) และสีแดง (+) ต้องปิดฝาก่อนเปิดไฟ');
lab('power', 'Power supply', 'เครื่องจ่ายไฟ', 'Set to a constant 100 V here. Black lead is negative, red lead is positive. DNA runs to red.', 'ในที่นี้ตั้งแรงดันคงที่ 100 V สายดำเป็นขั้วลบ สายแดงเป็นขั้วบวก DNA วิ่งไปหาสีแดง');
lab('imager', 'Gel imager', 'เครื่องถ่ายภาพเจล', 'The gel goes on the tray and the drawer closes. UV light makes the stained DNA glow, and the camera shows it on the screen.', 'วางเจลบนถาดแล้วปิดลิ้นชัก แสง UV ทำให้ DNA ที่ย้อมสีเรืองแสง กล้องจะแสดงภาพบนหน้าจอ');
lab('tubewall', 'Thin tube wall', 'ผนังหลอดบาง');
lab('liquid', 'Reaction mix', 'สารละลายปฏิกิริยา', 'Up to 50 µL. Zoom in to go inside.', 'ไม่เกิน 50 µL ซูมเข้าเพื่อเข้าไปข้างใน');
lab('heatblock', 'Heat block', 'บล็อกให้ความร้อน', L.block.c.en, L.block.c.th);
lab('heatedlid', 'Heated lid', 'ฝาร้อน', L.lid.c.en, L.lid.c.th);
lab('tip', 'Pipette tip', 'ทิป');
lab('s_template', 'Template DNA', 'DNA แม่แบบ', 'A long double helix. Only a short part of it lies between the two primer sites.', 'เกลียวคู่สายยาว มีเพียงช่วงสั้น ๆ ที่อยู่ระหว่างตำแหน่งจับของไพรเมอร์สองเส้น');
lab('s_primF', 'Primer 2550F', 'ไพรเมอร์ 2550F', '21 nucleotides, single-stranded. About 6 × 10¹² copies in the tube.', 'สายเดี่ยว 21 นิวคลีโอไทด์ มีราว 6 × 10¹² เส้นในหลอด');
lab('s_primR', 'Primer 2718R', 'ไพรเมอร์ 2718R', '21 nucleotides, single-stranded. About 6 × 10¹² copies in the tube.', 'สายเดี่ยว 21 นิวคลีโอไทด์ มีราว 6 × 10¹² เส้นในหลอด');
lab('s_dntp', 'dNTP', 'dNTP', 'A free nucleotide with three phosphates. Four kinds: A, T, G and C.', 'นิวคลีโอไทด์อิสระที่มีฟอสเฟตสามหมู่ มีสี่ชนิดคือ A T G และ C');
lab('s_mg', 'Mg²⁺', 'Mg²⁺', 'Magnesium ions. Taq needs them at its active site.', 'ไอออนแมกนีเซียม Taq ต้องใช้ที่บริเวณเร่ง');
lab('s_taq', 'Taq polymerase', 'Taq พอลิเมอเรส', 'Shape from the crystal structure 3KTQ (large fragment, about 7 nm).', 'รูปร่างจากโครงสร้างผลึก 3KTQ (ชิ้นใหญ่ของเอนไซม์ ราว 7 nm)');
lab('s_prodZ', 'Z product, 593 bp', 'ผลผลิต Z 593 คู่เบส', 'Copied from the Z chromosome. Drawn shorter than real: 593 bp is about 200 nm long.', 'คัดลอกจากโครโมโซม Z วาดสั้นกว่าจริง 593 คู่เบสยาวราว 200 nm');
lab('s_prodW', 'W product, 447 bp', 'ผลผลิต W 447 คู่เบส', 'Copied from the W chromosome. Only hens have it.', 'คัดลอกจากโครโมโซม W มีเฉพาะในเพศเมีย');
lab('t_5a', '5′', '5′'); lab('t_3a', '3′', '3′'); lab('t_5b', '5′', '5′'); lab('t_3b', '3′', '3′');
lab('t_primF', 'Primer 2550F', 'ไพรเมอร์ 2550F', 'Pairs with the lower strand. Its 3′ end points right.', 'จับกับสายล่าง ปลาย 3′ ชี้ไปทางขวา');
lab('t_primR', 'Primer 2718R', 'ไพรเมอร์ 2718R', 'Pairs with the upper strand. Its 3′ end points left.', 'จับกับสายบน ปลาย 3′ ชี้ไปทางซ้าย');
lab('t_taq', 'Taq', 'Taq', 'Reads the template 3′ to 5′ and builds the new strand 5′ to 3′.', 'อ่านแม่แบบจาก 3′ ไป 5′ และสร้างสายใหม่จาก 5′ ไป 3′');
lab('t_new', 'New strand', 'สายใหม่');
lab('t_exact', 'Exact target length', 'ยาวพอดีเป้าหมาย', 'Both strands start and stop at a primer. Two gold lines make one exact-length double strand.', 'ทั้งสองสายเริ่มและจบที่ตำแหน่งไพรเมอร์ เส้นสีทองสองเส้นคือ DNA สายคู่ที่ยาวพอดีหนึ่งชิ้น');
lab('t_orig', 'Original strand', 'สายตั้งต้น', 'One of the two strands we started with. It is never used up: it is copied again in every cycle.', 'หนึ่งในสองสายที่เริ่มต้น สายนี้ไม่หายไปไหน และถูกคัดลอกซ้ำทุกรอบ');
lab('t_more', 'DNA continues', 'DNA ยังยาวต่อไป', 'The chromosome goes on for millions of base pairs.', 'โครโมโซมยังยาวต่อไปอีกหลายล้านคู่เบส');
lab('a_template', 'Template strand', 'สายแม่แบบ', 'Read from 3′ to 5′. This is the real Z chromosome sequence next to primer 2718R.', 'ถูกอ่านจาก 3′ ไป 5′ เป็นลำดับเบสจริงของโครโมโซม Z ข้างไพรเมอร์ 2718R');
lab('a_new', 'New strand', 'สายใหม่', 'Grows only at its 3′ end.', 'ยาวขึ้นที่ปลาย 3′ เท่านั้น');
lab('a_dntp', 'Incoming dNTP', 'dNTP ที่กำลังเข้ามา', 'Only a base that pairs with the template fits the active site well.', 'เฉพาะเบสที่เข้าคู่กับแม่แบบเท่านั้นที่พอดีกับบริเวณเร่ง');
lab('a_ppi', 'PPi leaves', 'PPi หลุดออก', 'Pyrophosphate: the last two phosphates of the dNTP.', 'ไพโรฟอสเฟต คือฟอสเฟตสองหมู่ท้ายของ dNTP');
lab('a_mg', 'Two Mg²⁺', 'Mg²⁺ สองไอออน', 'Held by two aspartates of Taq (D610 and D785). They help the 3′-OH join the new nucleotide.', 'ถูกจับไว้โดยกรดแอสพาร์ติกสองตัวของ Taq (D610 และ D785) ช่วยให้หมู่ 3′-OH เชื่อมกับนิวคลีโอไทด์ใหม่');
lab('a_taq', 'Taq polymerase', 'Taq พอลิเมอเรส', 'Shaped like a right hand: fingers close on the dNTP, the palm does the chemistry, the thumb holds the DNA.', 'รูปร่างคล้ายมือขวา นิ้วหุบจับ dNTP ฝ่ามือทำปฏิกิริยา และนิ้วโป้งจับ DNA');
lab('a_hbond', 'Hydrogen bonds', 'พันธะไฮโดรเจน', 'Two between A and T, three between G and C.', 'A กับ T มีสองพันธะ G กับ C มีสามพันธะ');
lab('a_primer', 'Primer 2718R', 'ไพรเมอร์ 2718R', L.primR.c.en, L.primR.c.th);
lab('g_ladder', 'L', 'L', '100 bp ladder: 12 bands from 100 to 1517 bp, used as a ruler. The 500 and 1000 bp bands are brighter so you can find your place.', 'Ladder 100 คู่เบส มี 12 แถบ ตั้งแต่ 100 ถึง 1517 คู่เบส ใช้เป็นไม้บรรทัด แถบ 500 และ 1000 คู่เบสสว่างกว่าแถบอื่น เพื่อให้หาตำแหน่งได้ง่าย');
lab('ladder', '100 bp ladder', 'Ladder 100 คู่เบส', 'DNA pieces of known length, already mixed with a purple loading dye here. Goes in the first lane.', 'ชิ้น DNA ที่ทราบความยาว ในที่นี้ผสมสีย้อมสีม่วงแล้ว หยอดในช่องแรก');
lab('g_shadow', 'Dye shadow', 'เงาของสีย้อม', 'The blue loading dye absorbs light and leaves a dark patch. It is not DNA, but it can hide a faint band.', 'สีย้อมสีน้ำเงินดูดกลืนแสงจึงเห็นเป็นรอยมืด ไม่ใช่ DNA แต่อาจบังแถบที่จางได้');
lab('g_m', 'M+', 'M+', 'Known male (ZZ).', 'ตัวควบคุมเพศผู้ (ZZ)'); lab('g_f', 'F+', 'F+', 'Known female (ZW).', 'ตัวควบคุมเพศเมีย (ZW)');
lab('g_n', 'N', 'N', 'No-DNA control: water in place of DNA. No product band should appear.', 'ใส่น้ำแทน DNA ไม่ควรมีแถบผลผลิต'); lab('g_s', 'S', 'S', 'Your sample.', 'ตัวอย่างของคุณ');
lab('g_neg', '− electrode', 'ขั้วลบ −'); lab('g_pos', '+ electrode', 'ขั้วบวก +');
lab('g_dye', 'Dye front', 'แนวสีย้อม', 'Bromophenol blue. It shows how far the run has gone, and runs near 300 bp here. It does not stain the DNA. The paler, slower dye behind it is xylene cyanol.', 'โบรโมฟีนอลบลู บอกว่ารันไปไกลเท่าใด ในที่นี้อยู่ราว 300 คู่เบส ไม่ได้ย้อม DNA สีที่จางและช้ากว่าคือไซลีนไซยานอล');
lab('g_z', 'Z, 593 bp', 'Z 593 คู่เบส'); lab('g_w', 'W, 447 bp', 'W 447 คู่เบส'); lab('g_well', 'Wells', 'หลุม');
lab('bp1000', '1000', '1000'); lab('bp500', '500', '500'); lab('bp100', '100', '100');
lab('p_agarose', 'Agarose fibres', 'เส้นใยอะกาโรส', 'Sugar chains from seaweed that set into a mesh.', 'สายพอลิแซ็กคาไรด์จากสาหร่ายที่แข็งตัวเป็นร่างแห');
lab('p_long', 'Z, 593 bp: slower', 'Z 593 คู่เบส: ช้ากว่า'); lab('p_short', 'W, 447 bp: faster', 'W 447 คู่เบส: เร็วกว่า');
lab('p_etbr', 'Ethidium bromide', 'เอทิเดียมโบรไมด์', 'A flat molecule that slides between base pairs and glows orange under UV.', 'โมเลกุลแบนที่แทรกระหว่างคู่เบสและเรืองแสงสีส้มใต้ UV');
lab('p_dir', 'Toward +', 'ไปทางขั้ว +');

PCR.ui = {
  title: T('PCR in 3D', 'PCR แบบ 3 มิติ'), next: T('Next', 'ถัดไป'), back: T('Back', 'ย้อนกลับ'), play: T('Play', 'เล่น'), pause: T('Pause', 'หยุด'), replay: T('Replay', 'เล่นซ้ำ'),
  start: T('Start', 'เริ่ม'), restart: T('Start again', 'เริ่มใหม่'), more: T('Go deeper', 'รายละเอียดเพิ่ม'), less: T('Show less', 'ย่อ'),
  labels: T('Labels', 'ป้ายชื่อ'), reset: T('Reset view', 'คืนมุมมอง'), full: T('Full screen', 'เต็มจอ'), about: T('About', 'เกี่ยวกับ'), tour: T('Autoplay', 'เล่นอัตโนมัติ'), guide: T('Follow the tour', 'ตามการนำชม'),
  sample: T('Your sample', 'ตัวอย่างของคุณ'), hen: T('Hen ZW', 'เพศเมีย ZW'), roo: T('Rooster ZZ', 'เพศผู้ ZZ'), mys: T('Mystery', 'ปริศนา'),
  call: T('What is your sample?', 'ตัวอย่างนี้เป็นเพศใด'), male: T('Male', 'เพศผู้'), female: T('Female', 'เพศเมีย'),
  yesM: T('Correct. One band at 593 bp: only Z, so ZZ, a male.', 'ถูกต้อง มีหนึ่งแถบที่ 593 คู่เบส คือมีเฉพาะ Z จึงเป็น ZZ เพศผู้'),
  yesF: T('Correct. Two bands, 593 and 447 bp: Z and W, a female.', 'ถูกต้อง มีสองแถบที่ 593 และ 447 คู่เบส คือมี Z และ W จึงเป็นเพศเมีย'),
  noM: T('Look again. Count the bands in the last lane and compare it with M+ and F+.', 'ลองดูอีกครั้ง นับแถบในช่องสุดท้ายแล้วเทียบกับ M+ และ F+'),
  tube: T('In the tube', 'ในหลอด'), cycle: T('Cycle', 'รอบที่'), of: T('of', 'จาก'), copies: T('copies', 'สำเนา'), log: T('Log', 'ลอการิทึม'), lin: T('Linear', 'เชิงเส้น'), key: [['#f0cf7a', T('exact', 'พอดี')], ['#9aabb2', T('longer', 'ยาวกว่า')], ['#3faba0', T('new', 'ใหม่')], ['#fffaf0', T('original', 'ตั้งต้น')]], shown: T('On screen', 'บนจอ'), one: T('from 1 molecule', 'จาก 1 โมเลกุล'), cell: T('from the DNA of 1 cell', 'จาก DNA ของ 1 เซลล์'), tubeN: T('In the whole tube', 'ทั้งหลอด'), stands: T('Each one drawn stands for', 'หนึ่งชิ้นที่วาดแทน'), ideal: T('perfect doubling (model)', 'เพิ่มสองเท่าทุกรอบ (แบบจำลอง)'),
  real: T('Real time', 'เวลาจริง'), molecules: T('double strands', 'ชิ้น (สายคู่)'), exact: T('exact length', 'ชิ้นยาวพอดี'),
  zoom: T('Zoom', 'ซูม'), hint: T('Drag to turn. Scroll or pinch to zoom.', 'ลากเพื่อหมุน เลื่อนล้อเมาส์หรือถ่างนิ้วเพื่อซูม')
};
PCR.recipe = [['water', 'ddH₂O', 35], ['buffer', T('10x buffer', 'บัฟเฟอร์ 10x'), 5], ['dntp', '10x dNTPs', 5], ['primF', '2550F', 1], ['primR', '2718R', 1], ['taq', 'Taq', 1], ['dna', T('DNA', 'DNA'), 2]];
})();
