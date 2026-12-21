/** Keep old deployment settings from restoring the previous customer's branding. */
const logo = process.env.NEXT_PUBLIC_CUSTOMER_LOGO?.trim();
const name = process.env.NEXT_PUBLIC_CUSTOMER_NAME?.trim();

const CUSTOMER_LOGO = {
	src: !logo || logo === "/images/customer-logo.png" ? "/images/header-logo.png" : logo,
	alt: !name || /noora|nait|نور[اآ]|آتیه پژوهان کیفیت/i.test(name)
		? "شرکت بازرسی آتیه پژوهان کیفیت"
		: name,
} as const;

export { CUSTOMER_LOGO };
