import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../brand';
import PageHeader from './PageHeader';
import { INK, MUTED, BORDER, GREEN as ACCENT, serif } from './storefront';

// =============================================================================
//  src/components/Shop/LegalPage.jsx: Terms and Conditions (/terms) and
//  Privacy Policy (/privacy)
//
//  Layout and tone follow the usual format of commodity exchanges in the
//  region: a title, an introduction, then plain titled sections in a formal
//  legal register. The wording is original and describes what the platform
//  actually does (accounts, payments, auctions, warehouse receipts).
//
//  DRAFT, not legal advice. Before going live:
//    1. fill in LEGAL below (company, address, email, governing law);
//    2. have both texts reviewed by a lawyer for the countries you operate in;
//    3. set LEGAL.reviewed = true to remove the "draft" notice.
// =============================================================================

export const LEGAL = {
  company: '',          // registered company name, e.g. "2tume Ltd"
  address: '',          // registered address
  email: '',            // legal / privacy contact, e.g. "support@2tume.com"
  phone: '',            // optional
  country: '',          // country of registration, e.g. "Uganda"
  governingLaw: '',     // e.g. "the laws of the Republic of Uganda"
  updated: '2026-11-29',
  reviewed: false,      // true once a lawyer has approved the texts
};

const NAME = BRAND.name;
const COMPANY = () => LEGAL.company || NAME;
const LAW = () => LEGAL.governingLaw || 'the laws of the country in which the Company is registered';
const AGE = () => (LEGAL.country ? `the age of majority in ${LEGAL.country}` : 'the age of majority in your country of residence');

// "at support@…" when an email is set, "through our contact page" otherwise.
const Mail = ({ email = 'at', page = 'through' }) => (LEGAL.email
  ? <>{email} <a href={`mailto:${LEGAL.email}`} style={{ color: ACCENT }}>{LEGAL.email}</a></>
  : <>{page} <Link to="/contactus" style={{ color: ACCENT }}>our contact page</Link></>);

const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// ── Terms and Conditions ─────────────────────────────────────────────────────
const TERMS = () => ({
  intro: [
    <>Welcome to {NAME}, a marketplace where agricultural commodities are stored in certified warehouses, graded, and sold at a fixed price or at auction. These Terms and Conditions (the &quot;Terms&quot;) govern your access to and use of the {NAME} website, its shop, its auctions and its receipt verification service (together, the &quot;Platform&quot;).</>,
    <>In these Terms, &quot;{NAME}&quot;, the &quot;Company&quot;, &quot;we&quot;, &quot;our&quot; or &quot;us&quot; refer to {COMPANY()}{LEGAL.address ? `, whose registered office is at ${LEGAL.address}` : ''}, and &quot;you&quot; or &quot;your&quot; refer to any person who accesses or uses the Platform, including on behalf of a company.</>,
    <>Please read these Terms carefully, as they affect your rights and obligations under the law. By accessing or using the Platform, you accept these Terms and our <Link to="/privacy" style={{ color: ACCENT }}>Privacy Policy</Link>. If you do not agree to them, you must not access or use the Platform. If you have any question about these Terms, please contact us <Mail />.</>,
  ],
  sections: [
    { title: 'Amendment', body: [
      'We may update these Terms from time to time, for legal or regulatory reasons or for the proper operation of the Platform. Revised Terms take effect when they are published on this page, with the date of the latest version shown at the top. Your continued use of the Platform after that date constitutes your acceptance of the revised Terms. Changes do not affect orders placed or bids made before they take effect.',
    ] },
    { title: 'General Conditions', body: [
      <>By accepting these Terms, you represent that you are at least {AGE()} and that these Terms form a valid and binding contract between you and the Company.</>,
      'You may not use the Platform for any unlawful or unauthorised purpose, nor in breach of any applicable law, including intellectual property laws. You must not transmit any virus, malicious code or other harmful material, or attempt to gain unauthorised access to the Platform, its systems or other users’ accounts.',
      'You agree not to reproduce, copy, scrape, sell, resell or otherwise exploit any part of the Platform or its content without our express written permission.',
    ] },
    { title: 'Accounts', body: [
      'Some services require an account. You must provide accurate, current and complete information, and keep it up to date. You are responsible for keeping your login details confidential and for all activity carried out through your account. You must notify us immediately of any unauthorised use of your account.',
    ] },
    { title: 'Permissions and Warranties', body: [
      'You warrant that all information you provide to us is true, accurate and not misleading. Where you act on behalf of a company or cooperative, you warrant that you are duly authorised to bind it.',
      'Where you submit content to the Platform, such as lot descriptions, photographs or documents, you warrant that you hold the rights needed to do so, and you grant us a non-exclusive, royalty-free licence to use, reproduce and display that content for the purpose of operating and promoting the Platform.',
    ] },
    { title: 'Lots, Grades and Prices', body: [
      'Lots offered on the Platform are stored in certified warehouses. Their grade and quality results are those recorded by the warehouse at the time of deposit and grading. Photographs and descriptions are provided in good faith; where they differ from the warehouse record, the warehouse record prevails.',
      'Prices are shown in the currency of the lot. Where you select another delivery country or currency, the price displayed is converted at the prevailing exchange rate and may include a regional adjustment. The amount payable is the amount confirmed at checkout.',
    ] },
    { title: 'Orders and Payment', body: [
      'An order is accepted when the payment is confirmed by the relevant payment provider. We may decline or cancel an order, including where a lot is no longer available or a price was displayed in manifest error, in which case any amount paid will be refunded.',
      'Payments are processed by third-party payment providers, including mobile money operators, DPO Pay and our card processor. Mobile money payments are charged in Ugandan shillings. Each order is paid in a single currency.',
      'Delivery or collection terms, timelines and costs are those displayed at checkout or agreed with you in writing. Recurring subscriptions are charged for each delivery as shown when you subscribe and may be paused or cancelled from the subscription management page.',
    ] },
    { title: 'Authorisation of Electronic Payments', body: [
      'When you pay by mobile money, a payment request is sent to the phone number you provide, and the payment is completed only when you approve it on that phone. You authorise us and our payment providers to initiate such requests for the amounts you confirm on the Platform. You are responsible for ensuring that the phone number, email address or card you use belongs to you or that you are authorised to use it.',
    ] },
    { title: 'Auctions', body: [
      'Participation in an auction may require registration, approval by us and, for certain sales, a refundable deposit. Your bidding limit may depend on that deposit and on the information you provide.',
      'Every bid is a binding offer to purchase the lot at the price per unit bid and may not be withdrawn. Where a bid is placed shortly before the close of a sale, the closing time may be extended to allow other bidders to respond.',
      'The highest valid bid at the close of the sale wins the lot. The winning bidder must pay within the payment deadline stated for the sale. Failing payment, the deposit may be forfeited and the lot may be offered to the next highest bidder or withdrawn. Deposits of unsuccessful bidders are returned.',
    ] },
    { title: 'Warehouse Receipts and Verification', body: [
      'The receipt verification service reads the warehouse register directly. Basic verification is free. Full details of a receipt may be unlocked for a fee, for the period stated, in the browser used for payment.',
      'Verification is provided to help you assess a receipt. It does not constitute a guarantee or financial advice and does not replace your own due diligence before lending against, purchasing or accepting goods.',
    ] },
    { title: 'Third Parties', body: [
      'The Platform relies on third-party services, including payment providers, warehouses and hosting providers, and may contain links to third-party websites. We are not responsible for the content, policies or practices of third parties, and your dealings with them are governed by their own terms.',
    ] },
    { title: 'Refusal or Discontinuance of Service', body: [
      'We may, at our discretion and without liability, refuse access to the Platform, suspend or close an account, or cancel pending bids or orders where we reasonably believe that these Terms have been breached, that information provided is false, or that a transaction is fraudulent or unlawful. You may close your account at any time by contacting us; obligations already incurred, such as winning bids or paid orders, remain enforceable.',
    ] },
    { title: 'Proprietary Rights to Content', body: [
      `The ${NAME} name, logo, website, design, software and content are owned by or licensed to the Company and are protected by intellectual property laws. Nothing in these Terms grants you any right to use them, except to view the Platform and to share links to it.`,
    ] },
    { title: 'Disclaimer of Warranties', body: [
      'The Platform is provided on an "as is" and "as available" basis. To the fullest extent permitted by law, we make no warranty that the Platform will be uninterrupted, error-free or free of harmful components, or that information published by third parties, including warehouses and sellers, is complete or accurate.',
    ] },
    { title: 'Disclaimer of Damages and Limitation of Liability', body: [
      'To the fullest extent permitted by law, the Company shall not be liable for any indirect, incidental, special or consequential loss, including loss of profit, revenue, data or goodwill, arising out of or in connection with your use of the Platform. Our total liability in connection with any order or transaction shall not exceed the amount you paid for it.',
      'We shall not be liable for any failure or delay caused by events beyond our reasonable control, including network or power failures, acts of government, natural disasters or civil unrest. Nothing in these Terms excludes or limits any liability that cannot be excluded or limited by law.',
    ] },
    { title: 'Indemnification', body: [
      'You agree to indemnify and hold harmless the Company, its directors, employees and partners from any claim, loss, liability or expense, including reasonable legal fees, arising out of your breach of these Terms, your misuse of the Platform or your violation of any law or third-party right.',
    ] },
    { title: 'Data Protection and Privacy', body: [
      <>We process your personal data in accordance with our <Link to="/privacy" style={{ color: ACCENT }}>Privacy Policy</Link>, which forms part of these Terms.</>,
    ] },
    { title: 'Cookies', body: [
      'The Platform does not use advertising cookies or third-party analytics. It stores a limited amount of information in your browser, such as your sign-in session and your cart, so that the Platform works properly. Details are given in our Privacy Policy.',
    ] },
    { title: 'Children', body: [
      <>The Platform is intended for businesses and adults. It is not directed at children, and persons under {AGE()} may not open an account.</>,
    ] },
    { title: 'Survival', body: [
      'Provisions which by their nature should survive the termination of these Terms, including those on proprietary rights, disclaimers, limitation of liability, indemnification and governing law, shall survive such termination.',
    ] },
    { title: 'Severability', body: [
      'If any provision of these Terms is found to be invalid or unenforceable, that provision shall be limited to the minimum extent necessary and the remaining provisions shall remain in full force and effect.',
    ] },
    { title: 'Your Acceptance of these Terms', body: [
      'By using the Platform, you signify your acceptance of these Terms. If you do not agree to them, please do not use the Platform.',
    ] },
    { title: 'Governing Law and Disputes', body: [
      `These Terms shall be governed by and construed in accordance with ${LAW()}. The parties shall first seek to resolve any dispute amicably. Failing an amicable settlement within thirty (30) days, the dispute shall be submitted to the competent courts.`,
    ] },
    { title: 'Contact', body: [
      <>Questions about these Terms may be sent <Mail email="to" />{LEGAL.phone ? `, or by telephone on ${LEGAL.phone}` : ''}{LEGAL.address ? `, or by post to ${COMPANY()}, ${LEGAL.address}` : ''}.</>,
    ] },
  ],
});

// ── Privacy Policy ───────────────────────────────────────────────────────────
const PRIVACY = () => ({
  intro: [
    <>This Privacy Policy explains how {COMPANY()}{LEGAL.address ? `, ${LEGAL.address}` : ''} (&quot;{NAME}&quot;, &quot;we&quot;, &quot;our&quot; or &quot;us&quot;) collects, uses, shares and protects personal data when you use the {NAME} website, shop, auctions and receipt verification service (the &quot;Platform&quot;). For the purposes of applicable data protection law, {COMPANY()} is the controller of the personal data described in this policy.</>,
    <>Please read this policy together with our <Link to="/terms" style={{ color: ACCENT }}>Terms and Conditions</Link>. By using the Platform, you acknowledge that your personal data will be processed as described below. If you have any question, please contact us <Mail />.</>,
  ],
  sections: [
    { title: 'Information We Collect', body: [
      'We collect only the information needed to operate the Platform:',
      { list: [
        <><b>Account information:</b> name, email address, phone number and account type (buyer, farmer, warehouse or administrator).</>,
        <><b>Order information:</b> lots purchased, quantities, delivery country and address, and the contact details used for the order.</>,
        <><b>Payment information:</b> payment method, amount, currency, status and transaction reference. Card details are entered directly with our card processor; we do not see or store full card numbers.</>,
        <><b>Auction information:</b> registration details (for companies, the company name, registration number and country of incorporation), supporting documents, deposits and bids.</>,
        <><b>Warehouse and farm information:</b> depositor details, the farms from which a lot originates (identifier and location, including GPS coordinates), weights, grades and quality measurements.</>,
        <><b>Verification information:</b> the receipt numbers you look up and, where you purchase full details, the phone number or email used for that payment.</>,
        <><b>Communications:</b> the messages you send us through the contact page.</>,
        <><b>Technical information:</b> server logs such as IP address, browser type and pages requested.</>,
      ] },
    ] },
    { title: 'How We Use Your Information', body: [
      { list: [
        'to create, secure and manage your account;',
        'to process, deliver and support your orders and subscriptions;',
        'to process payments and refunds through our payment providers;',
        'to operate auctions, including checking eligibility, holding and returning deposits, and recording bids and results;',
        'to issue warehouse receipts and allow their authenticity to be verified;',
        'to detect and prevent fraud, abuse and security incidents;',
        'to comply with our legal obligations, including tax, accounting and traceability requirements;',
        'to communicate with you about your orders, bids and account. We do not send marketing messages without your consent.',
      ] },
    ] },
    { title: 'Legal Basis for Processing', body: [
      'We process personal data where it is necessary to perform our contract with you (for example, to deliver an order or run an auction), to comply with a legal obligation, for our legitimate interests in operating a secure and trustworthy marketplace, or, where required, with your consent, which you may withdraw at any time.',
    ] },
    { title: 'Information Made Public', body: [
      'Certain information is published by design, so that buyers can rely on it: lot pages show the commodity, origin country, grade, quality results and price; the free verification page shows whether a receipt is genuine, its status, commodity, warehouse and grade; and paid receipt details show the farms of origin, their location and compliance status. The price paid for a receipt and the depositor’s account details are never made public.',
    ] },
    { title: 'Disclosure to Third Parties', body: [
      'We do not sell personal data. We disclose it only to:',
      { list: [
        'payment providers that process your payments, including mobile money operators (such as MTN and Airtel) through our payment gateway, DPO Pay and our card processor (Cybersource);',
        'warehouses that store and grade the lots you deposit or purchase;',
        'service providers that host our servers and store files on our behalf, under contractual obligations of confidentiality;',
        'public authorities, regulators or courts, where disclosure is required by law.',
      ] },
    ] },
    { title: 'Authorisation of Electronic Payments', body: [
      'When you pay by mobile money, we share your phone number and the amount with the mobile money operator so that a payment request can be sent to your phone. The payment is completed only once you approve it. Payment providers process your data in accordance with their own privacy policies.',
    ] },
    { title: 'Cookies and Browser Storage', body: [
      'We do not use advertising cookies or third-party analytics or tracking tools. The Platform stores a limited amount of information in your browser so that it works properly: your sign-in session, your cart, the lots you save, the delivery country you select for prices, access keys for receipt details you have purchased, and which activity notifications you have already seen. You may clear this information at any time through your browser settings; some features will then be reset.',
    ] },
    { title: 'Security', body: [
      'We implement appropriate technical and organisational measures to protect personal data, including encrypted connections, hashed passwords and restricted access on a need-to-know basis. Payment details are handled by certified payment providers. No system is completely secure; should a personal data breach affect you, we will notify you and the competent authority as required by law.',
    ] },
    { title: 'International Transfers', body: [
      'Our users, payment providers and hosting providers may be located in different countries. Where personal data is transferred outside your country, we take reasonable steps to ensure it remains protected in accordance with this policy and applicable law.',
    ] },
    { title: 'Data Retention', body: [
      'We retain personal data for as long as your account is active and as long as necessary for the purposes described in this policy. Records of orders, payments, auctions and warehouse receipts are retained for the periods required by accounting, tax and traceability rules. Server logs are retained for a limited period and then deleted.',
    ] },
    { title: 'Your Rights', body: [
      'Subject to applicable law, you have the right to request access to your personal data, to have it corrected or deleted, to object to or restrict certain processing, to withdraw your consent, and to receive a copy of your data. Some data cannot be deleted while we are legally required to retain it, such as records linked to a warehouse receipt or a payment.',
      <>To exercise your rights, please contact us <Mail />. You also have the right to lodge a complaint with the data protection authority of your country.</>,
    ] },
    { title: 'Children', body: [
      <>The Platform is intended for businesses and adults and is not directed at children. We do not knowingly collect personal data from persons under {AGE()}.</>,
    ] },
    { title: 'Amendments', body: [
      'We may amend this Privacy Policy from time to time. The revised policy takes effect when it is published on this page, with the date of the latest version shown at the top. Where changes are significant, we will notify you on the Platform or by email.',
    ] },
    { title: 'Governing Law', body: [
      `This Privacy Policy shall be governed by ${LAW()}, together with the data protection laws applicable to you.`,
    ] },
    { title: 'Contact', body: [
      <>Requests and questions about this policy or your personal data may be sent <Mail email="to" />{LEGAL.phone ? `, or by telephone on ${LEGAL.phone}` : ''}{LEGAL.address ? `, or by post to ${COMPANY()}, ${LEGAL.address}` : ''}.</>,
    ] },
  ],
});

const DOCS = {
  terms: { title: 'Terms and', accent: 'Conditions', build: TERMS, other: { to: '/privacy', label: 'Privacy Policy' } },
  privacy: { title: 'Privacy', accent: 'Policy', build: PRIVACY, other: { to: '/terms', label: 'Terms and Conditions' } },
};

const Block = ({ item }) => (item && item.list
  ? <ul className="lg-list">{item.list.map((li, i) => <li key={i}>{li}</li>)}</ul>
  : <p className="lg-p">{item}</p>);

const LegalPage = ({ doc = 'terms' }) => {
  const d = DOCS[doc];
  const { intro, sections } = d.build();
  useEffect(() => { window.scrollTo(0, 0); }, [doc]);

  return (
    <div>
      <PageHeader eyebrow="Legal" title={d.title} accent={d.accent}
        lede={`Last updated ${fmtDay(LEGAL.updated)}`} />

      <article className="lg-doc">
        {!LEGAL.reviewed && (
          <p className="lg-draft" role="note">
            Draft under legal review. It describes how {NAME} operates today and may be amended before its final version.
          </p>
        )}

        {intro.map((p, i) => <p key={i} className="lg-p">{p}</p>)}

        {sections.map(s => (
          <section key={s.title} className="lg-section">
            <h2 style={{ ...serif, fontSize: 'clamp(19px, 1.8vw, 22px)', fontWeight: 600, letterSpacing: '-0.01em', color: INK, margin: '0 0 12px' }}>
              {s.title}
            </h2>
            {s.body.map((item, k) => <Block key={k} item={item} />)}
          </section>
        ))}

        <p className="lg-other">
          See also our <Link to={d.other.to} style={{ color: ACCENT, fontWeight: 600 }}>{d.other.label}</Link>.
        </p>
      </article>

      <style>{`
        .lg-doc { max-width: 820px; margin: 0 auto; padding: clamp(40px, 6vw, 72px) 24px 110px; }
        .lg-draft { font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.6; color: ${MUTED}; margin: 0 0 32px;
          padding: 10px 14px; border-left: 3px solid #b45309; background: rgba(180,83,9,0.06); border-radius: 0 8px 8px 0; }
        .lg-section { margin-top: 38px; }
        .lg-p { font-family: 'Inter', sans-serif; font-size: 15.5px; line-height: 1.8; color: ${INK}; opacity: .88; margin: 0 0 14px; text-align: justify; hyphens: auto; }
        .lg-list { font-family: 'Inter', sans-serif; font-size: 15.5px; line-height: 1.75; color: ${INK}; opacity: .88; margin: 0 0 14px; padding-left: 22px; list-style: disc; }
        .lg-list li { margin-bottom: 8px; }
        .lg-other { font-family: 'Inter', sans-serif; font-size: 14.5px; color: ${MUTED}; margin: 48px 0 0; padding-top: 24px; border-top: 1px solid ${BORDER}; }
        @media (max-width: 620px) { .lg-p { text-align: left; } }
        @media print { .live-feed, header { display: none !important; } }
      `}</style>
    </div>
  );
};

export default LegalPage;
