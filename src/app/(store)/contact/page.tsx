import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { whatsappLink } from "@/lib/catalogue";
import { ordersOpen } from "@/lib/server";
import { getShop } from "@/lib/shop";
import { Doc } from "../parts";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("Contact · Look In", "How to reach Look In about a kurti, a size or an order.", "/contact");

/** Shows whatever the owner has filled in under Settings, and nothing made up. */
export default async function Contact() {
  const { settings } = await getShop();
  const { contact_phone: phone, contact_email: email } = settings as Record<string, string>;
  const address = (settings.shop_address as string) || BUSINESS.address;
  const whatsapp = whatsappLink(String(settings.whatsapp_number));
  const instagram = String(settings.instagram_url).startsWith("https://") ? String(settings.instagram_url) : null;
  const place = encodeURIComponent(address);

  return (
    <Doc title="Contact us" line="Questions about a kurti, a size or an order.">
      {!address && !phone && !email && !whatsapp && !instagram ? (
        <p className="note">Our contact details will be here soon.</p>
      ) : (
        <>
          <p>Have your order number ready if you are asking about an order.</p>
          <dl>
            {whatsapp && <div><dt>WhatsApp</dt><dd><a href={whatsapp}>Message us</a></dd></div>}
            {phone && <div><dt>Phone</dt><dd><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a></dd></div>}
            {email && <div><dt>Email</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div>}
            {instagram && <div><dt>Instagram</dt><dd><a href={instagram}>Follow us</a></dd></div>}
            {address && <div><dt>Shop</dt><dd className="lines-kept">{address}</dd></div>}
          </dl>
          {address && (
            <>
              <iframe className="map" title="Map showing the shop" loading="lazy" referrerPolicy="no-referrer"
                src={`https://www.google.com/maps?q=${place}&output=embed`} />
              <div className="buttons more">
                <a className="btn outline" href={`https://www.google.com/maps/search/?api=1&query=${place}`}>Open in Google Maps</a>
              </div>
            </>
          )}
        </>
      )}

      <h2 id="seller">Seller details</h2>
      <dl>
        <div><dt>Brand</dt><dd>{String(settings.shop_name)}</dd></div>
        <div><dt>Business</dt><dd>{BUSINESS.tradeName} (sole proprietorship)</dd></div>
        <div><dt>Proprietor</dt><dd>{BUSINESS.proprietor}</dd></div>
        <div><dt>GSTIN</dt><dd>{BUSINESS.gstin}</dd></div>
        <div><dt>Registered address</dt><dd>{BUSINESS.address}</dd></div>
      </dl>

      <h2 id="grievance">Grievance officer</h2>
      <p>For a complaint about a product, an order, a payment or your personal details, contact our grievance officer. We acknowledge every complaint within 48 hours and resolve it within one month of receiving it.</p>
      <dl>
        <div><dt>Name</dt><dd>{BUSINESS.proprietor}, Proprietor</dd></div>
        {phone && <div><dt>Phone</dt><dd><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a></dd></div>}
        {email && <div><dt>Email</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div>}
        <div><dt>Address</dt><dd>{BUSINESS.address}</dd></div>
      </dl>
      {ordersOpen() &&<p className="after"><Link href="/track">Track an order</Link></p>}
    </Doc>
  );
}
