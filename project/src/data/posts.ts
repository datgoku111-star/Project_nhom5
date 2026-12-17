import __posts from "./jsons/__posts.json";
import { DEMO_CATEGORIES } from "./taxonomies";
import { PostDataType } from "./types";
import { DEMO_AUTHORS } from "./authors";
import { Route } from "@/routers/types";

const POST_ANGLES = [
  {
    focus: "practical insights and key highlights worth noting",
    quotePrefix: "The greatest value comes from a practical and sustainable approach",
    takeawayLead: "Key Highlight",
  },
  {
    focus: "in-depth perspectives from our editorial team and specialists",
    quotePrefix: "What makes the difference is attention to detail and consistency",
    takeawayLead: "Lesson Learned",
  },
  {
    focus: "emerging trends shaping modern user habits",
    quotePrefix: "Meaningful innovation always starts from real-world needs",
    takeawayLead: "Notable Trend",
  },
  {
    focus: "hands-on experience and essential takeaways",
    quotePrefix: "Thorough preparation helps optimize both experience and cost",
    takeawayLead: "Practical Tip",
  },
  {
    focus: "behind-the-scenes stories and an inspiring journey",
    quotePrefix: "Every step forward is built on persistence and curiosity",
    takeawayLead: "Main Takeaway",
  },
];

// FOR MAIN DEMO
const DEMO_POSTS = __posts.map((post, index): PostDataType => {
  //  ##########  GET CATEGORY BY CAT ID ######## //
  const categories = post.categoriesId.map(
    (id) => DEMO_CATEGORIES.filter((taxonomy) => taxonomy.id === id)[0]
  );
  const author = DEMO_AUTHORS.filter((user) => user.id === post.authorId)[0];
  const categoryName = categories[0]?.name || "News";
  const angle = POST_ANGLES[index % POST_ANGLES.length];
  const cleanTitle = post.title.trim();

  return {
    ...post,
    href: `/blog/${post.id}` as Route<string>,
    author,
    categories: [categories[0]],
    content: {
      intro: `This article, "${cleanTitle}" (${categoryName}), explores ${angle.focus}. Written by ${author?.displayName || "Editorial Team"} on ${post.date}.`,
      sections: [
        {
          heading: `Overview: ${cleanTitle}`,
          paragraphs: [
            `${post.desc} Today, topics within ${categoryName} are drawing increasing attention because of their direct impact on everyday experiences and productivity.`,
            `From the perspective of ${author?.displayName || "the author"}, article #${post.index} outlines the background, core factors, and the most notable recent developments.`,
          ],
        },
        {
          heading: `Detailed Analysis & Key Perspectives`,
          paragraphs: [
            `With an estimated reading time of ${post.readingTime} minutes, readers can quickly grasp the central ideas behind "${cleanTitle}" without unnecessary filler.`,
            `Community engagement has reached ${post.viewdCount.toLocaleString("en-US")} views and ${post.commentCount} comments, sparking active discussion around this topic.`,
          ],
        },
      ],
      quote: `${angle.quotePrefix} — ${author?.displayName || "Editorial Team"} on "${cleanTitle}".`,
      takeaways: [
        `${angle.takeawayLead} 1: Understand the core ideas behind "${cleanTitle}" in the ${categoryName} category.`,
        `${angle.takeawayLead} 2: Apply these practical insights flexibly to fit your personal or team workflow.`,
        `${angle.takeawayLead} 3: Follow upcoming stories and updates from ${author?.displayName || "Editorial Team"}.`,
      ],
    },
  } as PostDataType;
});

export { DEMO_POSTS };
