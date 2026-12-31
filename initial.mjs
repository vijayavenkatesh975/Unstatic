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
