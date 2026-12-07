ALTER TABLE "fee_structures" ADD COLUMN "pricing_method" varchar(30) DEFAULT 'fixed_amount' NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_structures" ADD COLUMN "eligible_course_unit_ids" uuid[];--> statement-breakpoint
ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_pricing_method_check" CHECK ("fee_structures"."pricing_method" IN ('fixed_amount', 'per_credit', 'computer_fee', 'flat_offer'));--> statement-breakpoint
ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_eligible_units_check" CHECK (("fee_structures"."pricing_method" = 'computer_fee' AND coalesce(cardinality("fee_structures"."eligible_course_unit_ids"), 0) > 0)
        OR ("fee_structures"."pricing_method" <> 'computer_fee' AND "fee_structures"."eligible_course_unit_ids" IS NULL));