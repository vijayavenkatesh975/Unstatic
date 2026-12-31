const now = () => new Date().toISOString();
export const initial = {
  categories: [
    "Construction",
    "Product Marketing",
    "Creative Experiences",
    "AI and Machine Learning",
    "Business Websites",
    "Web Applications",
    "Experimental Projects",
  ],
  projects: ["creative-experiences-intro", "perfume-eau-de-parfum"].map(
    (host, i) => ({
      id: "cf936b08-884f-46d0-a1fb-fa82543850d" + i,
      url: "https://" + host + ".onrender.com/",
      title: i
        ? "Perfume — Eau de Parfum"
        : "Beyond the Scroll — Creative Experiences",
      description: i
        ? "An interactive luxury perfume film, 360° bottle explorer, fragrance discovery quiz, live engraving studio, and demonstration showroom."
        : "An interactive 3D creative marketing showcase featuring Blender Cycles assets, real-time WebGL2 inspection, material customization, and scroll-driven storytelling.",
      category: i ? "Product Marketing" : "Creative Experiences",
      tags: i ? "HTML, CSS, JavaScript" : "WebGL2, Blender",
      image: "/" + i + ".jpg",
      mobile: "/" + i + "m.jpg",
      published: true,
      featured: true,
      created: now(),
      status: "Unknown",
      checked: "",
    }),
  ),
};

initial.projects.push({
  "id": "59b138eb-d3fe-4202-aed5-bb2e901028cb",
  "url": "https://two027-a-new-chapter.onrender.com/",
  "title": "2027 — A New Chapter",
  "description": "Wind the clock, flick through memories, release a wish into the night sky and light up 2027 with a personalised greeting.",
  "category": "Creative Experiences",
  "tags": "New Year, Interactive, Three.js, Blender, Animation",
  "image": "/2027.jpg",
  "mobile": "/2027m.jpg",
  "published": true,
  "featured": true,
  "created": "2026-12-31T09:14:00Z",
  "status": "Online",
  "checked": "2026-12-31T09:14:00Z",
  "archived": false,
  "embed": true,
  "icon": "https://two027-a-new-chapter.onrender.com/star.svg"
});
