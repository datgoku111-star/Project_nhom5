import __posts from "./jsons/__posts.json";
import { DEMO_CATEGORIES } from "./taxonomies";
import { PostDataType } from "./types";
import { DEMO_AUTHORS } from "./authors";
import { Route } from "@/routers/types";

const POST_ANGLES = [
  {
    focus: "trải nghiệm thực tế và những điểm nổi bật đáng chú ý",
    quotePrefix: "Giá trị lớn nhất đến từ cách tiếp cận thực tế và bền vững",
    takeawayLead: "Điểm nhấn cốt lõi",
  },
  {
    focus: "góc nhìn chuyên sâu từ đội ngũ biên tập và chuyên gia",
    quotePrefix: "Sự khác biệt nằm ở chi tiết nhỏ và tính nhất quán",
    takeawayLead: "Bài học rút ra",
  },
  {
    focus: "xu hướng mới đang định hình thói quen người dùng hiện đại",
    quotePrefix: "Đổi mới hiệu quả luôn bắt đầu từ nhu cầu thật",
    takeawayLead: "Xu hướng nổi bật",
  },
  {
    focus: "kinh nghiệm triển khai và những lưu ý quan trọng cần biết",
    quotePrefix: "Chuẩn bị kỹ lưỡng giúp tối ưu cả trải nghiệm lẫn chi phí",
    takeawayLead: "Lưu ý thực hành",
  },
  {
    focus: "câu chuyện hậu trường và hành trình phát triển đầy cảm hứng",
    quotePrefix: "Mỗi bước tiến đều được tạo nên từ sự kiên trì",
    takeawayLead: "Thông điệp chính",
  },
];

// FOR MAIN DEMO
const DEMO_POSTS = __posts.map((post, index): PostDataType => {
  //  ##########  GET CATEGORY BY CAT ID ######## //
  const categories = post.categoriesId.map(
    (id) => DEMO_CATEGORIES.filter((taxonomy) => taxonomy.id === id)[0]
  );
  const author = DEMO_AUTHORS.filter((user) => user.id === post.authorId)[0];
  const categoryName = categories[0]?.name || "Tin tức";
  const angle = POST_ANGLES[index % POST_ANGLES.length];
  const cleanTitle = post.title.trim();

  return {
    ...post,
    href: `/blog/${post.id}` as Route<string>,
    author,
    categories: [categories[0]],
    content: {
      intro: `Bài viết "${cleanTitle}" (chuyên mục ${categoryName}) tập trung phân tích ${angle.focus}. Nội dung được biên soạn bởi ${author?.displayName || "Ban biên tập"} vào ngày ${post.date}.`,
      sections: [
        {
          heading: `Tổng quan về ${cleanTitle}`,
          paragraphs: [
            `${post.desc} Trong bối cảnh hiện nay, chủ đề thuộc nhóm ${categoryName} đang nhận được nhiều sự quan tâm nhờ tác động trực tiếp đến trải nghiệm và hiệu quả sử dụng hằng ngày.`,
            `Qua góc nhìn của ${author?.displayName || "tác giả"}, bài viết số #${post.index} làm rõ bối cảnh hình thành, các yếu tố then chốt và những thay đổi đáng chú ý nhất trong thời gian gần đây.`,
          ],
        },
        {
          heading: `Phân tích chi tiết & Điểm đáng chú ý`,
          paragraphs: [
            `Với thời lượng đọc khoảng ${post.readingTime} phút, độc giả có thể nắm bắt nhanh các khía cạnh trọng tâm xoay quanh "${cleanTitle}" mà không bị dàn trải.`,
            `Thống kê tương tác ghi nhận ${post.viewdCount.toLocaleString("en-US")} lượt xem cùng ${post.commentCount} bình luận thảo luận sôi nổi xoay quanh nội dung này.`,
          ],
        },
      ],
      quote: `${angle.quotePrefix} — trích chia sẻ từ ${author?.displayName || "tác giả"} trong bài "${cleanTitle}".`,
      takeaways: [
        `${angle.takeawayLead} 1: Hiểu rõ trọng tâm của chủ đề "${cleanTitle}" trong chuyên mục ${categoryName}.`,
        `${angle.takeawayLead} 2: Áp dụng linh hoạt các gợi ý thực tế phù hợp với nhu cầu cá nhân hoặc đội ngũ.`,
        `${angle.takeawayLead} 3: Theo dõi thêm các cập nhật liên quan từ tác giả ${author?.displayName || "Ban biên tập"}.`,
      ],
    },
  } as PostDataType;
});

export { DEMO_POSTS };
