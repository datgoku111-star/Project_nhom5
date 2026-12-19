export const NAVIGATION_TRANSLATION_KEYS: Record<string, string> = {
  Home: "headerMenuHome",
  "Online booking": "headerMenuOnlineBooking",
  "Real estate": "headerMenuRealEstate",
  "Home 3": "headerMenuHome3",
  "Five columns": "Five columns",
  "Listing Page": "Listing Page",
  "Listing pages": "headerMenuListingPages",
  "Stay listings": "headerMenuStayListings",
  "Stay page": "Stay page",
  "Stay page (map)": "Stay page (map)",
  "Stay Detail": "Stay Detail",
  "Food Services": "headerMenuFoodServices",
  "Laundry Services": "headerMenuLaundryServices",
  "Experiences listings": "headerMenuExperienceListings",
  "Experiences page": "Experiences page",
  "Experiences page (map)": "Experiences page (map)",
  "Experiences Detail": "Experiences Detail",
  "Cars listings": "headerMenuCarListings",
  "Cars page": "Cars page",
  "Cars page (map)": "Cars page (map)",
  "Car Detail": "Car Detail",
  Templates: "headerTemplates",
  Checkout: "headerMenuCheckout",
  "Pay done": "headerMenuPaymentComplete",
  "Account page": "headerMenuAccountPage",
  Subscription: "headerMenuSubscription",
  Admin: "headerMenuAdmin",
  "Room incidents": "headerMenuRoomIncidents",
  "Lost and found": "headerMenuLostFound",
  "Sự cố phòng": "headerMenuRoomIncidents",
  "Đồ thất lạc": "headerMenuLostFound",
  "Other pages": "headerMenuOtherPages",
  "Blog page": "headerMenuBlog",
  "Blog single": "headerMenuBlogDetail",
  About: "headerMenuAbout",
  "Contact us": "headerMenuContact",
  Login: "headerMenuLogin",
  Signup: "headerMenuSignup",
};

export function localizeNavigationLabel(
  name: string,
  t: (key: string) => string
): string {
  const key = NAVIGATION_TRANSLATION_KEYS[name];
  return key ? t(key) : t(name);
}
