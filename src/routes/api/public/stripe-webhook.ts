import { createFileRoute } from "@tanstack/react-router";
import process from "node:process";

export const Route = createFileRoute("/api/public/stripe-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const sig = request.headers.get("stripe-signature");
        if (!sig) return new Response("Missing signature", { status: 400 });
        const body = await request.text();
        const secret = process.env.STRIPE_WEBHOOK_SECRET;
        if (!secret) return new Response("Webhook secret not configured", { status: 500 });

        const { default: Stripe } = await import("stripe");
        const stripeKey = process.env.STRIPE_SECRET_KEY;
        if (!stripeKey) return new Response("Stripe key not configured", { status: 500 });
        const stripe = new Stripe(stripeKey);

        let event: import("stripe").Stripe.Event;
        try {
          event = await stripe.webhooks.constructEventAsync(body, sig, secret);
        } catch (err) {
          return new Response(`Invalid signature: ${(err as Error).message}`, { status: 401 });
        }

        const { getSupabaseAdmin } = await import("@/integrations/supabase/admin.server");
        const admin = getSupabaseAdmin();

        try {
          switch (event.type) {
            case "checkout.session.completed": {
              const s = event.data.object as import("stripe").Stripe.Checkout.Session;
              const userId = (s.metadata?.user_id as string) ?? null;
              const customerId =
                typeof s.customer === "string" ? s.customer : (s.customer?.id ?? null);
              const subscriptionId =
                typeof s.subscription === "string" ? s.subscription : (s.subscription?.id ?? null);
              if (userId) {
                await admin
                  .from("profiles")
                  .update({
                    plan: "pro",
                    stripe_customer_id: customerId,
                    stripe_subscription_id: subscriptionId,
                  })
                  .eq("id", userId);
              }
              break;
            }
            case "customer.subscription.updated": {
              const sub = event.data.object as import("stripe").Stripe.Subscription;
              const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
              const active = sub.status === "active" || sub.status === "trialing";
              await admin
                .from("profiles")
                .update({
                  plan: active ? "pro" : "free",
                  stripe_subscription_id: active ? sub.id : null,
                })
                .eq("stripe_customer_id", customerId);
              break;
            }
            case "customer.subscription.deleted": {
              const sub = event.data.object as import("stripe").Stripe.Subscription;
              const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
              await admin
                .from("profiles")
                .update({ plan: "free", stripe_subscription_id: null })
                .eq("stripe_customer_id", customerId);
              break;
            }
            default:
              break;
          }
          return new Response("ok");
        } catch (err) {
          console.error("Webhook handler error:", err);
          return new Response(`Handler error: ${(err as Error).message}`, { status: 500 });
        }
      },
    },
  },
});
