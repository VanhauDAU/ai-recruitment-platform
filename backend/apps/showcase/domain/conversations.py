"""Kịch bản tin nhắn NTD ↔ ứng viên theo giai đoạn hồ sơ, nhiều biến thể để không lặp.

Placeholder: ``{c}`` tên ứng viên, ``{you}`` cách NTD gọi ứng viên (bạn/em), ``{me}`` NTD
tự xưng (mình/anh/chị), ``{r}`` cách ứng viên gọi NTD (anh/chị), ``{rn}`` tên NTD,
``{job}`` chức danh, ``{brand}`` thương hiệu, ``{rtitle}`` chức danh NTD, ``{day}`` ngày
gợi ý, ``{salary}`` mức lương mong muốn, ``{notice}`` thời gian báo nghỉ.
"""

RECRUITER_OPENERS = (
    'Chào {c}, {me} là {rn} – {rtitle} bên {brand}. Cảm ơn {you} đã ứng tuyển vị trí {job}. '
    '{me_cap} đã xem CV và thấy kinh nghiệm của {you} khá phù hợp với team. {you_cap} có thể sắp xếp '
    'một buổi phỏng vấn trong tuần này không?',
    'Hi {c}, {me} là {rn} phụ trách tuyển dụng ở {brand}. Hồ sơ {job} của {you} đã qua vòng sàng lọc rồi nhé. '
    '{me_cap} muốn hẹn {you} trao đổi khoảng 45 phút, {you} rảnh khung giờ nào trong mấy ngày tới?',
    'Chào {c}! {me_cap} là {rn} bên {brand}. Team đang rất cần người cho vị trí {job} và CV của {you} gây ấn '
    'tượng với quản lý trực tiếp. {you_cap} cho {me} xin lịch rảnh để sắp xếp phỏng vấn nhé.',
    'Chào {c}, {me} là {rn} ({rtitle}, {brand}). {me_cap} liên hệ về hồ sơ {job} {you} gửi hôm trước. '
    'Trước khi hẹn lịch, {you} cho {me} hỏi nhanh: mức lương mong muốn và thời gian {you} có thể bắt đầu đi làm?',
)

CANDIDATE_OPENER_REPLIES = (
    'Dạ em chào {r} {rn} ạ. Em cảm ơn {r} đã phản hồi. Em có thể sắp xếp được ạ, em rảnh các buổi chiều '
    'từ thứ 3 đến thứ 5 tuần này.',
    'Dạ em chào {r} ạ, em cảm ơn {r} đã liên hệ. Em sắp xếp được sáng {day} hoặc cả ngày thứ 6 ạ.',
    'Em chào {r} {rn}. Dạ em rất mong được trao đổi thêm về vị trí này. Lịch của em khá linh hoạt, '
    '{r} cứ hẹn giờ phù hợp với team ạ.',
    'Dạ vâng ạ, em cảm ơn {r}. Mức lương mong muốn của em khoảng {salary}, em cần báo trước công ty cũ '
    '{notice} nên có thể bắt đầu sau đó ạ.',
)

RECRUITER_BEFORE_INVITE = (
    'Ok {you}, {me} gửi lịch hẹn ngay bên dưới nhé. {you_cap} bấm xác nhận giúp {me} là được.',
    'Cảm ơn {you}. {me_cap} đặt lịch theo khung giờ {you} đề xuất rồi, {you} xác nhận giúp {me} nhé.',
    'Tuyệt quá, {me} gửi thư mời phỏng vấn ở dưới. Buổi đầu có {me} và trưởng nhóm tham gia.',
    'Noted {you} nhé. {me_cap} gửi lịch luôn, nếu giờ đó chưa tiện thì {you} chọn "Đề nghị đổi giờ" giúp {me}.',
)

CANDIDATE_AFTER_ACCEPT = (
    'Dạ em đã xác nhận lịch rồi ạ. Em cảm ơn {r}!',
    'Em xác nhận rồi ạ. Cho em hỏi buổi phỏng vấn em cần chuẩn bị gì thêm không {r}?',
    'Dạ em nhận được lịch rồi ạ, hẹn gặp {r} hôm đó.',
    'Em đã bấm xác nhận ạ. Em có cần mang theo bản cứng CV hay portfolio không {r}?',
)

RECRUITER_PREP_TIPS = (
    '{you_cap} không cần chuẩn bị gì nhiều đâu, cứ chia sẻ thật về các dự án đã làm là được. Hẹn gặp {you}!',
    'Buổi đầu chủ yếu trao đổi kinh nghiệm và định hướng thôi {you}. Nếu có sản phẩm, dự án tiêu biểu thì '
    '{you} mang theo để demo nhé.',
    '{you_cap} chỉ cần mang CCCD để đăng ký ra vào tòa nhà. Tới nơi {you} gọi {me} xuống đón nhé.',
    'Link phỏng vấn {me} để trong thư mời rồi, {you} vào sớm 5 phút để kiểm tra mic và camera giúp {me} nhé.',
)

CANDIDATE_QUESTIONS = (
    'Dạ em chào {r}, em vừa ứng tuyển vị trí {job}. Cho em hỏi vị trí này có làm hybrid được không ạ?',
    'Em chào anh/chị ạ. Em đã gửi CV cho vị trí {job}, cho em hỏi khi nào em có thể nhận được phản hồi ạ?',
    'Dạ em chào {r}, cho em hỏi thêm về vị trí {job}: team hiện có bao nhiêu người và em sẽ báo cáo cho ai ạ?',
    'Em chào {r} ạ. Em muốn hỏi vị trí {job} có thời gian thử việc bao lâu và có hưởng 100% lương không ạ?',
    'Dạ em chào {r}. Em đang ở {city}, cho em hỏi công ty có hỗ trợ chi phí nếu em chuyển công tác không ạ?',
)

RECRUITER_ANSWERS = (
    'Chào {c}, vị trí này làm tại văn phòng từ thứ 2 đến thứ 6, sau thử việc có thể đăng ký làm từ xa 1–2 ngày '
    'mỗi tuần {you} nhé.',
    'Chào {c}, {me} đang tổng hợp hồ sơ, dự kiến cuối tuần này sẽ phản hồi kết quả sàng lọc cho {you}. '
    'Cảm ơn {you} đã quan tâm!',
    'Hi {c}, team hiện có 6 bạn, {you} sẽ làm việc trực tiếp với trưởng nhóm. Chi tiết hơn {me} sẽ chia sẻ '
    'ở buổi phỏng vấn nhé.',
    'Chào {c}, thử việc 2 tháng, hưởng 100% lương và đầy đủ phụ cấp {you} nhé.',
    'Chào {c}, công ty có hỗ trợ một tháng tiền nhà cho bạn chuyển công tác. {me_cap} sẽ trao đổi kỹ hơn khi '
    'hồ sơ qua vòng sàng lọc.',
)

CANDIDATE_THANKS = (
    'Dạ em cảm ơn {r} nhiều ạ!',
    'Dạ vâng, em cảm ơn {r} đã chia sẻ ạ.',
    'Em hiểu rồi ạ, cảm ơn {r}!',
    'Dạ em cảm ơn ạ, em chờ tin từ {r}.',
)

RECRUITER_AFTER_INTERVIEW = (
    'Cảm ơn {c} đã dành thời gian phỏng vấn hôm nay. {me_cap} sẽ tổng hợp ý kiến của hội đồng và báo kết '
    'quả trong 3–5 ngày làm việc nhé.',
    'Hi {c}, cảm ơn {you} về buổi trao đổi. Trưởng nhóm đánh giá khá cao phần chia sẻ dự án của {you}. '
    '{me_cap} sẽ cập nhật bước tiếp theo sớm.',
    'Cảm ơn {you} đã tham gia buổi phỏng vấn. Nếu {you} có thêm portfolio hoặc tài liệu nào muốn bổ sung thì '
    'gửi cho {me} trong tuần này nhé.',
)

CANDIDATE_AFTER_INTERVIEW = (
    'Dạ em cảm ơn {r} và anh chị trong hội đồng ạ. Em mong sớm nhận được tin tốt.',
    'Em cảm ơn {r} ạ, buổi trao đổi hôm nay em học được nhiều điều.',
    'Dạ vâng ạ, em chờ phản hồi từ {r}. Chúc {r} một ngày làm việc vui vẻ!',
)

RECRUITER_OFFER = (
    'Chúc mừng {c}! Hội đồng đã thống nhất mời {you} về đội ngũ {brand}. {me_cap} gửi thư mời nhận việc qua '
    'email trong hôm nay, {you} xem và phản hồi giúp {me} nhé.',
    'Tin vui cho {you} nè {c}: {you} đã trúng tuyển vị trí {job}. {me_cap} sẽ gọi điện trao đổi chi tiết về '
    'ngày nhận việc và các giấy tờ cần chuẩn bị.',
)

CANDIDATE_OFFER_REPLY = (
    'Dạ em cảm ơn {r} rất nhiều ạ! Em rất vui và mong sớm được làm việc cùng team.',
    'Ôi em cảm ơn {r} ạ. Em sẽ xem thư mời và phản hồi trong hôm nay ạ.',
    'Dạ em cảm ơn {r} và công ty đã tin tưởng ạ. Em sẽ chuẩn bị giấy tờ đầy đủ.',
)

INTERVIEW_ROUNDS = (
    'Vòng 1 – Phỏng vấn chuyên môn',
    'Phỏng vấn với trưởng nhóm',
    'Vòng 1',
    'Phỏng vấn sơ bộ',
)
INTERVIEW_NOTES = (
    'Buổi phỏng vấn gồm trao đổi kinh nghiệm (30 phút) và một bài tình huống ngắn (15 phút).',
    'Bạn vui lòng mang theo CCCD để đăng ký ra vào tòa nhà.',
    'Hội đồng gồm trưởng nhóm và chuyên viên tuyển dụng. Bạn có thể chuẩn bị câu hỏi về dự án và đội ngũ.',
    'Nếu cần đổi giờ, bạn chọn "Đề nghị đổi giờ" và ghi khung giờ thuận tiện giúp mình nhé.',
)
RESCHEDULE_NOTES = (
    'Dạ hôm đó em vướng lịch làm việc ở công ty cũ, em xin dời sang chiều hôm sau được không ạ?',
    'Em xin phép đổi sang khung 16h–17h giúp em ạ, em cảm ơn.',
)
DECLINE_NOTES = (
    'Em xin lỗi, em vừa nhận được một lời mời khác phù hợp hơn nên xin phép không tham gia phỏng vấn ạ.',
    'Dạ hiện em chưa sắp xếp được thời gian, em xin phép từ chối lần này ạ.',
)
EMPLOYER_NOTES = (
    'Giao tiếp tốt, kinh nghiệm đúng mảng, cần hỏi thêm về kỹ năng quản lý thời gian.',
    'Ứng viên chủ động, đã từng làm dự án tương tự. Mời vòng 2 nếu ngân sách phù hợp.',
    'Kỹ năng chuyên môn ổn, mong muốn lương hơi cao so với khung.',
    'Phù hợp văn hóa team, cần kiểm tra thêm khả năng tiếng Anh.',
    'Hồ sơ mạnh, ưu tiên xếp lịch sớm.',
)
COVER_LETTERS = (
    'Em đã theo dõi {brand} một thời gian và rất thích cách công ty phát triển sản phẩm. Với kinh nghiệm '
    'hiện tại, em tin mình có thể đóng góp ngay cho vị trí {job}. Em mong có cơ hội được trao đổi thêm.',
    'Kính gửi anh/chị phụ trách tuyển dụng, em ứng tuyển vị trí {job}. Em có nền tảng phù hợp với mô tả '
    'công việc và mong muốn được học hỏi trong môi trường chuyên nghiệp của {brand}.',
    'Chào anh/chị, em quan tâm vị trí {job} vì công việc gắn với thế mạnh của em. Em có thể bắt đầu đi làm '
    'trong vòng 2–4 tuần. Cảm ơn anh/chị đã dành thời gian xem hồ sơ.',
)
SALARIES = (
    '12–15 triệu',
    '15–18 triệu',
    '18–22 triệu',
    '20–25 triệu',
    '25–30 triệu',
    'thỏa thuận theo năng lực',
)
NOTICES = ('2 tuần', '30 ngày', '45 ngày', '1 tuần')
WEEKDAYS = ('thứ 2', 'thứ 3', 'thứ 4', 'thứ 5', 'thứ 6')


def addressing(*, recruiter_gender, recruiter_age, candidate_age, rnd):
    """Xưng hô hợp ngữ cảnh: NTD lớn tuổi hơn hẳn thì anh/chị – em, ngược lại mình – bạn."""
    elder = recruiter_age - candidate_age >= 4
    pronoun = 'anh' if recruiter_gender == 'male' else 'chị'
    if elder and rnd.random() < 0.8:
        me, you = pronoun, 'em'
    else:
        me, you = 'mình', 'bạn'
    return {
        'me': me,
        'me_cap': me.capitalize(),
        'you': you,
        'you_cap': you.capitalize(),
        'r': pronoun,
    }


def render(template, **values):
    text = template.format(**values)
    return text[0].upper() + text[1:] if text else text
