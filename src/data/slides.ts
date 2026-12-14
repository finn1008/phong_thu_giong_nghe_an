export type VoicePersonaGender = 'female' | 'male';

export interface VoicePersonaDefinition {
  id: VoicePersonaGender;
  shortLabel: string;
  roleName: string;
  ageGender: string;
  baseVoiceId: string;
}

export interface SlideItem {
  id: number;
  code: string;
  sectionLabel: string;
  title: string;
  fileName: string;
  defaultText: string;
  isCustom?: boolean;
}

export const SHARED_VOICE_TRAITS = {
  region:
    'Người Nghệ An (giọng xứ Nghệ): thanh hỏi, thanh ngã, thanh nặng hơi trầm và nặng đặc trưng vùng miền nhưng rõ chữ, mộc mạc, chân chất.',
  emotion:
    'Ngoan ngoãn, lễ phép, hồn nhiên, chân thật; hơi rụt rè nhẹ ở đầu câu nhưng nhiệt tình khi kể chuyện.',
  pacing:
    'Tốc độ vừa phải, hơi nhanh nhẹ ở các đoạn hào hứng, chậm lại rõ ràng ở dấu chấm, dấu phẩy với nhịp thở tự nhiên.',
  consistencyRule:
    'Khóa cố định 100% cao độ, âm sắc, tốc độ nền và ngữ điệu Nghệ An của nhân vật đã chọn xuyên suốt toàn bộ các slide; đọc chính xác từng chữ, không thêm bớt.',
} as const;

export const VOICE_PERSONAS: Record<VoicePersonaGender, VoicePersonaDefinition> = {
  female: {
    id: 'female',
    shortLabel: 'Nữ lớp 6 · Xứ Nghệ',
    roleName: 'Nữ học sinh lớp 6 — Người Nghệ An',
    ageGender:
      'Học sinh nữ lớp 6 (khoảng 11 – 12 tuổi), chất giọng thiếu niên nữ trong trẻo, non nớt tự nhiên, cao độ hơi thanh và sáng.',
    baseVoiceId: 'Kore',
  },
  male: {
    id: 'male',
    shortLabel: 'Nam lớp 6 · Xứ Nghệ',
    roleName: 'Nam học sinh lớp 6 — Người Nghệ An',
    ageGender:
      'Học sinh nam lớp 6 (khoảng 11 – 12 tuổi), chất giọng thiếu niên nam trong trẻo, non nớt tự nhiên, sáng rõ và mộc mạc.',
    baseVoiceId: 'Puck',
  },
};

export function toSafeFileSlug(input: string, maxWords = 7, fallback = 'Thuyet_Minh'): string {
  const ascii = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, maxWords)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('_');

  return ascii || fallback;
}

export function buildSlideFileName(orderNumber: number, title: string): string {
  const num = String(orderNumber).padStart(2, '0');
  return `Slide_${num}_${toSafeFileSlug(title, 7, 'Thuyet_Minh')}.wav`;
}

export const DEFAULT_PROJECT_NAME = 'Trống đồng Đông Sơn (Nhóm 3)';

export const INITIAL_SLIDES: SlideItem[] = [
  {
    id: 1,
    code: 'Slide 01',
    sectionLabel: 'Bìa sách',
    title: 'Trống đồng Đông Sơn (Nhóm 3)',
    fileName: 'Slide_01_Bia_Sach_Trong_Dong_Dong_Son.wav',
    defaultText:
      'Kính thưa thầy cô giáo cùng toàn thể các bạn! Hôm nay, em xin đại diện cho Nhóm 3 giới thiệu đến mọi người một báu vật vô giá, niềm tự hào ngàn đời của dân tộc Việt Nam – đó chính là Trống đồng Đông Sơn. Nhắc đến thời đại dựng nước Văn Lang – Âu Lạc, không một biểu tượng nào hội tụ đầy đủ tinh hoa trí tuệ, tài hoa và hồn thiêng sông núi của người Việt cổ sâu sắc như những chiếc trống đồng. Xin mời thầy cô và các bạn cùng mở từng trang sách khám phá hành trình lịch sử và vẻ đẹp kỳ diệu của kiệt tác này.',
  },
  {
    id: 2,
    code: 'Slide 02',
    sectionLabel: 'Phần 1',
    title: 'Niên Đại Ra Đời & Cái Nôi Văn Minh',
    fileName: 'Slide_02_Nien_Dai_Va_Cai_Noi_Van_Minh.wav',
    defaultText:
      'Mở đầu hành trình, chúng ta hãy cùng tìm hiểu về nguồn gốc và niên đại ra đời của trống đồng Đông Sơn. Trống đồng Đông Sơn xuất hiện từ khoảng thế kỷ thứ bảy trước Công nguyên cho đến thế kỷ thứ nhất, thứ hai sau Công nguyên. Đây chính là thời kỳ phát triển rực rỡ nhất của nền văn minh sông Hồng, gắn liền với nhà nước Văn Lang của các vua Hùng và tiếp nối sang thời đại Âu Lạc của An Dương Vương. Qua hai bức ảnh bên trái, ta có thể cảm nhận rõ dáng vẻ cổ kính, bề thế của những chiếc trống đồng đã đi cùng lịch sử dựng nước của cha ông.',
  },
  {
    id: 3,
    code: 'Slide 03',
    sectionLabel: 'Phần 2',
    title: 'Không Gian Phân Bố & Bảo Vật Tiêu Biểu',
    fileName: 'Slide_03_Khong_Gian_Phan_Bo_Va_Bao_Vat.wav',
    defaultText:
      'Về không gian phân bố, như thể hiện trên bản đồ bên trang trái, cái nôi hình thành văn hóa trống đồng tập trung đậm đặc tại lưu vực ba con sông lớn là sông Hồng, sông Mã và sông Cả, thuộc vùng Bắc Bộ và Bắc Trung Bộ ngày nay. Từ vùng đất Tổ này, trống đồng Đông Sơn đã lan tỏa rộng khắp khu vực Đông Nam Á, khẳng định sức giao lưu văn hóa mạnh mẽ của cư dân Việt cổ. Trong hàng trăm chiếc trống được phát hiện, nổi tiếng nhất là nhóm trống cổ điển hình – những chiếc trống lâu đời, kích thước lớn và tinh xảo nhất, tiêu biểu như trống Ngọc Lũ, Hoàng Hạ, Cổ Loa và Sông Đà, đều được tôn vinh là Bảo vật Quốc gia.',
  },
  {
    id: 4,
    code: 'Slide 04',
    sectionLabel: 'Phần 3',
    title: 'Cấu Tạo Cân Đối Ba Phần',
    fileName: 'Slide_04_Cau_Tao_Can_Doi_Ba_Phan.wav',
    defaultText:
      'Không chỉ mang giá trị lịch sử, trống đồng Đông Sơn còn khiến giới khảo cổ học thế giới kinh ngạc bởi cấu tạo cân đối chuẩn mực. Nhìn vào hình dáng chiếc trống bên trái, một chiếc trống đồng hoàn chỉnh gồm ba phần rõ rệt. Trên cùng là mặt trống tròn phẳng, vừa là nơi trực tiếp gõ tạo âm thanh, vừa tập trung những hoa văn tinh xảo nhất. Tiếp đến là phần tang trống phình rộng cân đối, có gắn hai cặp quai kép trang trí hình dây thừng bện vừa để khiêng trống, vừa tạo điểm nhấn thẩm mỹ. Bên dưới là phần thân hình trụ thẳng đứng và chân choãi dần ra ở đáy, giúp trống đứng vững chãi và tạo thành hộp cộng hưởng âm vang.',
  },
  {
    id: 5,
    code: 'Slide 05',
    sectionLabel: 'Phần 4',
    title: 'Bí Quyết Luyện Kim & Âm Học',
    fileName: 'Slide_05_Bi_Quyet_Luyen_Kim_Va_Am_Hoc.wav',
    defaultText:
      'Để đúc được một khối đồng lớn với những hoa văn siêu mảnh cách đây hơn hai nghìn năm, nghệ nhân Việt cổ đã sở hữu bí quyết luyện kim bậc thầy. Thứ nhất là khả năng pha chế hợp kim đồng, thiếc và chì theo tỷ lệ vàng, giúp kim loại nóng chảy có độ loãng vừa đủ để điền đầy từng chi tiết nhỏ trong khuôn mà không bị nứt hay rỗ khí. Thứ hai là kỹ thuật làm khuôn đất sét nhiều mảnh lắp ghép cực kỳ chính xác để đúc liền khối, như có thể thấy qua phần thân trống sắc nét ở ảnh minh họa. Đặc biệt, độ dày mỏng giữa mặt, tang và thân trống còn được tính toán khoa học theo nguyên lý âm học, giúp tiếng trống có thể vang xa hàng cây số.',
  },
  {
    id: 6,
    code: 'Slide 06',
    sectionLabel: 'Phần 5',
    title: 'Bố Cục Đồng Tâm & Thần Mặt Trời',
    fileName: 'Slide_06_Bo_Cuc_Dong_Tam_Va_Than_Mat_Troi.wav',
    defaultText:
      'Bước sang phần giải mã hoa văn trên mặt trống, nhìn vào hai bức ảnh chụp chính diện bên trái, thầy cô và các bạn sẽ thấy toàn bộ họa tiết được bố trí thành nhiều vòng tròn đồng tâm, chuyển động xoay ngược chiều kim đồng hồ. Ngự trị ngay chính giữa tâm trống luôn là hình tượng ngôi sao nổi nhiều cánh – thường là mười hai, mười bốn hoặc mười sáu cánh. Đây chính là biểu tượng của thần Mặt Trời – nguồn ánh sáng, sự sống và khát vọng mưa thuận gió hòa của cư dân nông nghiệp lúa nước. Từng tia nắng vươn tỏa đều đặn tạo nên trục cân xứng hài hòa cho toàn bộ mặt trống.',
  },
  {
    id: 7,
    code: 'Slide 07',
    sectionLabel: 'Phần 6',
    title: 'Bức Tranh Đời Sống & Tâm Hồn Việt Cổ',
    fileName: 'Slide_07_Buc_Tranh_Doi_Song_Viet_Co.wav',
    defaultText:
      'Bao quanh Mặt Trời ở trung tâm là cả một bức tranh thu nhỏ phản ánh sinh động đời sống và tâm hồn người Việt cổ. Quan sát bản rập và ảnh phóng đại từng vòng hoa văn bên trang trái, ta bắt gặp những cảnh lao động đời thường hết sức gần gũi như nam nữ giã gạo chày tay, mái nhà sàn uốn cong và những con thuyền chiến rẽ sóng. Xen kẽ vào đó là không khí lễ hội cộng đồng tưng bừng với hình ảnh người hóa trang mũ lông chim nhảy múa, thổi khèn và đánh trống đồng. Ở các vòng ngoài là đàn chim Lạc sải cánh bay cao, đàn hươu nai cùng những dải hoa văn răng cưa, vòng tròn tiếp tuyến tạo nên một tổng thể vừa chân thực vừa giàu chất thơ.',
  },
  {
    id: 8,
    code: 'Slide 08',
    sectionLabel: 'Phần 7',
    title: 'Công Năng & Sức Sống Trường Tồn',
    fileName: 'Slide_08_Cong_Nang_Va_Suc_Song_Truong_Ton.wav',
    defaultText:
      'Trong đời sống xưa, trống đồng Đông Sơn giữ ba công năng thiêng liêng: vừa là nhạc khí trong các nghi lễ cầu mùa, lễ hội cộng đồng; vừa là hiệu lệnh quân sự vang rền thúc giục quân sĩ mỗi khi chống giặc ngoại xâm; đồng thời là biểu tượng cho quyền uy và địa vị của các vị thủ lĩnh bộ lạc. Trải qua hàng nghìn năm lịch sử, giá trị của trống đồng vẫn vẹn nguyên sức sống. Ngày nay, nhiều chiếc trống cổ được bảo tồn trang trọng tại các bảo tàng lớn như Bảo tàng Lịch sử Quốc gia. Họa tiết ngôi sao và cánh chim Lạc còn trở thành nguồn cảm hứng bất tận trong kiến trúc, mỹ thuật, và phiên bản trống đồng thường được Việt Nam chọn làm quà tặng ngoại giao gửi tới bạn bè quốc tế.',
  },
  {
    id: 9,
    code: 'Slide 09',
    sectionLabel: 'Phần 8',
    title: 'Tổng Kết & Lời Cảm Ơn',
    fileName: 'Slide_09_Tong_Ket_Va_Loi_Cam_On.wav',
    defaultText:
      'Như vậy, Nhóm 3 đã cùng thầy cô và các bạn đi qua hành trình khám phá Trống đồng Đông Sơn qua bốn dấu ấn lớn: từ nguồn gốc văn minh sông Hồng, cấu tạo ba phần cùng kỹ thuật đúc đồng đỉnh cao, đến hệ thống hoa văn giàu nhân sinh quan và sức sống trường tồn tới hôm nay. Trống đồng Đông Sơn thực sự là kết tinh rực rỡ của trí tuệ, tâm hồn và bản sắc văn hóa Việt – niềm tự hào nối liền quá khứ hào hùng với hiện tại và tương lai. Phần trình bày của Nhóm 3 đến đây là kết thúc. Xin chân thành cảm ơn thầy cô và các bạn đã chú ý lắng nghe!',
  },
];

export function countVietnameseWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function estimateReadingSeconds(text: string): number {
  // Natural Vietnamese 6th-grade reading pace: ~145 words per minute (~2.4 words/sec)
  const words = countVietnameseWords(text);
  return Math.max(4, Math.round(words / 2.4));
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
