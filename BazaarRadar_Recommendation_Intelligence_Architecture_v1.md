# BazaarRadar --- Recommendation & Intelligence System

**Document:** Recommendation & Intelligence Architecture\
**Version:** 1.0\
**Status:** Proposed architecture --- for review, not yet implemented\
**Database foundation:** PostgreSQL + PostGIS\
**Backend architecture:** FastAPI modular monolith\
**Primary goal:** Help customers discover suitable nearby shops and help
shopkeepers make better product, inventory, and purchasing decisions.

------------------------------------------------------------------------

## 1. Vision and product boundaries

BazaarRadar should not be only a list of trending products. It should
connect two useful experiences:

1.  **Customer Discovery:** Help a customer find the right product,
    compare relevant nearby shops, understand price/availability
    freshness, and contact a shop.
2.  **Retail Intelligence:** Help a shopkeeper understand local demand,
    emerging trends, product opportunities, stock risks, and recommended
    reorder quantities.

Both experiences share a common product catalogue, shop/listing data,
location information, and carefully aggregated customer-interest
signals.

### 1.1 Core questions BazaarRadar should answer

**For customers** - Where can I find this product nearby? - Which shops
list this product or a close alternative? - Which option best matches my
budget, distance, and availability needs? - Is the displayed price or
availability recently verified? - How can I contact the shop?

**For shopkeepers** - Which products are gaining demand in my locality
and shop category? - Which products are popular online but not yet
showing local demand? - Which products are being searched for or
enquired about by customers? - What should I reorder, how much, and
when? - Why is the system recommending this product? - How reliable is
the recommendation and how fresh is its supporting data?

### 1.2 Product principles

1.  Local demand is more important than raw global popularity.
2.  Social-media popularity is a signal, not proof of sales.
3.  Customer searches, enquiries, and confirmed sales are different
    signals.
4.  A recommendation must consider the individual shop, not just the
    city.
5.  Unknown price or stock must remain unknown; never invent it.
6.  Every important insight should show its source, freshness, and
    confidence.
7.  The system must continue working when an optional external data
    provider fails.
8.  Start with rules and statistics; introduce ML/DL/LLMs only where
    they add measurable value.
9.  Sponsored placement must never silently distort organic relevance.
10. Collect only data needed for a clear product purpose, with
    appropriate notice, consent, and retention controls.

------------------------------------------------------------------------

## 2. Two connected engines

### 2.1 Customer Discovery Engine

The customer-facing engine searches public shop listings and ranks them
against the customer's query and preferences.

**Inputs** - Search query and selected filters. - Product catalogue and
variants. - Public shop-product listings. - Publicly shareable prices
and stock status. - Shop location and customer-selected/current search
location. - Listing freshness. - Shop reliability signals, once enough
trustworthy data exists.

**Outputs** - Matching products. - Nearby shops carrying/listing those
products. - Price and availability only when shared and sufficiently
fresh. - Distance and relevant shop details. - Organic relevance
ranking. - Contact action or enquiry.

**Important:** Basic Mode shops can appear through public product
listings even when inventory, price, or stock is unknown. Intelligence
Mode data must not expose private purchase price, exact stock quantity,
or sales history.

### 2.2 Retail Intelligence Engine

The shop-facing engine creates shop-specific insights and
recommendations.

**Inputs** - Shop category and location. - Product listings and
variants. - Inventory and inventory events. - Sales records. - Customer
search and enquiry aggregates. - External trend observations, if
legitimately accessible. - Seasonal, weather, festival, and local-event
context. - Shopkeeper feedback on previous recommendations.

**Outputs** - Local demand insights. - Emerging/rising/peak/declining
trend indicators. - Product opportunity ranking. - Demand forecast when
sufficient historical data exists. - Reorder point and suggested
quantity. - Confidence and explanation. - Feedback capture: accepted,
ignored, modified, or rejected.

Only eligible Intelligence Mode shops with sufficient and reasonably
fresh data should receive stock/reorder recommendations. Basic Mode
shops can still contribute public listings to customer discovery, but
they do not receive private inventory-based recommendations.

------------------------------------------------------------------------

## 3. Recommendation types --- keep them separate

Do not create one generic score that tries to solve every problem.
BazaarRadar needs several related but distinct ranking/decision tasks.

  ---------------------------------------------------------------------------
  Recommendation type User              Main question     Initial method
  ------------------- ----------------- ----------------- -------------------
  Product discovery   Customer          Which products    Search relevance +
                                        match my search?  filters

  Shop ranking        Customer          Which shop is     Weighted rules
                                        best for this     
                                        product?          

  Explore feed        Customer          What relevant     Category/location
                                        products might    rules;
                                        interest me?      personalization
                                                          later

  Trend ranking       Shopkeeper        Which             Aggregated
                                        products/styles   signals +
                                        are gaining       statistics
                                        attention?        

  Product opportunity Shopkeeper        Which trend fits  Rule-based scoring
                                        my shop and       
                                        market?           

  Reorder             Shopkeeper        How much should I Inventory rules,
  recommendation                        replenish?        then forecasting ML

  Supplier/purchase   Future            Where/how should  Out of initial
  planning                              I procure?        scope
  ---------------------------------------------------------------------------

These outputs should not be conflated. For example, a product can be
trending but unsuitable for a particular shop, and a shop can rank
highly for a customer without being a good candidate for a paid
promotion.

------------------------------------------------------------------------

## 4. Customer Discovery Engine

### 4.1 Search workflow

1.  Customer enters a query, such as "black oversized T-shirt under
    ₹700".
2.  Search service interprets product terms, attributes, size, brand,
    and budget where possible.
3.  Catalogue matching finds canonical products and variants.
4.  Geographic search finds active shops in the selected area/radius.
5.  Public listing rules filter products and permitted
    price/availability fields.
6.  Ranking service scores product-shop matches.
7.  API returns results with clear freshness/unknown indicators.
8.  Customer can open a shop profile, call/message, or submit an
    enquiry.

### 4.2 Shop ranking factors

Initial ranking can use a transparent weighted score. Example factors:

-   **Product match:** Exact variant or close catalogue match.
-   **Availability:** Confirmed available, unknown, or unavailable.
-   **Price fit:** Within customer's stated budget; only if public price
    exists.
-   **Distance:** Travel distance from the selected location.
-   **Listing freshness:** How recently the shop verified the
    listing/stock/price.
-   **Shop reliability:** Verified profile and trustworthy customer
    feedback, only after enough evidence.
-   **Customer preference:** Cheapest, nearest, preferred brands, or
    other explicit filters.

Do not assign fake values to unknown data. An unknown stock status must
not be treated as confirmed available. A stale listing should be
labelled stale or down-ranked.

A possible initial score is:

`ShopMatchScore = w1*ProductMatch + w2*Availability + w3*PriceFit + w4*DistanceFit + w5*Freshness + w6*Reliability`

Weights are initial product decisions and must be evaluated with real
search outcomes. Do not train a ranking model before collecting
sufficient labelled interactions.

### 4.3 Search and Explore

Support two customer journeys:

**Search** - Explicit intent: product, category, brand, budget, size,
colour, locality. - Search results should prioritize query relevance.

**Explore** - Nearby popular categories/products. - New listings. -
Seasonal collections. - Locally relevant products. - Similar products
and alternatives.

Explore should initially use simple locality/category aggregates and
editorial/seasonal rules. Personalized recommendations can be added
later when user history is sufficient and the user has appropriate
controls.

### 4.4 Customer activity events

Potential events: - `SEARCH_SUBMITTED` - `SEARCH_RESULT_VIEWED` -
`PRODUCT_VIEWED` - `SHOP_VIEWED` - `FILTER_APPLIED` -
`PRICE_COMPARISON_USED` - `ENQUIRY_STARTED` - `ENQUIRY_SUBMITTED` -
`SHOP_CONTACT_CLICKED` - `FAVOURITE_ADDED` (future) -
`PURCHASE_CONFIRMED` (only when a reliable confirmation mechanism
exists)

Store the minimum useful event fields: - Event type. - Event
timestamp. - Product/category/variant reference when relevant. - Coarse
location or locality context when permitted and needed. - Search/session
identifier. - User identifier only where necessary and allowed;
otherwise use privacy-preserving pseudonymous identifiers. -
Source/surface and relevant filter context.

Do not collect precise continuous location history by default. Use an
explicit location choice or permission and retain only the geographic
precision needed for nearby discovery and aggregated market analysis.

### 4.5 Interpreting customer signals

Treat signals according to their strength:

1.  Search = interest.
2.  Product view = consideration.
3.  Availability/price check = stronger consideration.
4.  Enquiry/contact = purchase intent, not guaranteed purchase.
5.  Confirmed sale = stronger demand evidence, subject to source
    quality.

Do not count every repeated search as a separate unique customer. Use
deduplication, session windows, rate limits, and aggregate counts. Avoid
sensitive personal profiling.

------------------------------------------------------------------------

## 5. Retail Intelligence Engine

### 5.1 Main sub-systems

1.  **Shop Eligibility:** Check Intelligence Mode, active shop,
    product/inventory data, and data sufficiency.
2.  **Data Aggregation:** Prepare shop, product, sales, enquiry, and
    local-demand features.
3.  **Trend Detection:** Detect product/category/style growth and
    lifecycle.
4.  **Market Segmentation:** Compare similar areas, shop types, and
    price bands.
5.  **Product Opportunity Scoring:** Estimate whether a trend fits a
    particular shop.
6.  **Demand Forecasting:** Predict expected sales/demand where
    historical data is adequate.
7.  **Inventory Optimization:** Calculate stock risk, reorder point, and
    suggested quantity.
8.  **Explanation & Confidence:** Explain why the item is recommended
    and what evidence is missing.
9.  **Feedback & Evaluation:** Compare recommendations with shopkeeper
    decisions and subsequent outcomes.

### 5.2 Market segmentation

Analyse demand at multiple levels:

-   Country/state/city.
-   Locality or market cluster.
-   Search radius or micro-market where data density allows.
-   Retail category and subcategory.
-   Shop type and assortment.
-   Price band.
-   Product/variant.

A shop should be compared with relevant peers, not every shop in the
city. A premium footwear shop and a budget grocery shop should not share
the same recommendation logic.

Do not infer culture or customer preferences from stereotypes. Use
validated sales/search patterns, reliable public calendars, local
observations, and appropriately aggregated data. If local evidence is
weak, mark the insight as a hypothesis with low confidence.

### 5.3 Trend signals and source classes

**First-party BazaarRadar data** - Customer searches and filters. -
Product and shop views. - Enquiries and contact actions. - Confirmed
purchases, if reliably captured. - Shop sales records. - Inventory
changes and stockouts.

**External data, only where access and terms permit** - Search interest
and trend services. - Officially available social-media
metadata/content. - Public creator content where access is permitted. -
Public e-commerce listings/rankings where permitted. - Weather, festival
calendars, and local events. - Public demographic or geographic datasets
with suitable licensing and resolution.

Do not assume an API provides unrestricted access to Instagram Reels or
arbitrary user feeds. Provider access, permissions, quotas, terms, and
data retention must be checked before implementation. Do not make the
product dependent on scraping that violates provider terms or applicable
law.

### 5.4 Social-media and visual trend analysis

If a permitted source provides text/metadata: - Extract caption,
hashtags, date, creator/source metadata, and permitted engagement
metrics. - Normalize text and map terms to canonical product/style
concepts. - Deduplicate reposts and repeated observations. - Record
source and geographic confidence.

If the actual image/video is legitimately accessible: - Sample selected
frames rather than processing every frame. - Use computer vision to
detect product types and visual attributes. - Use image embeddings to
group visually similar products/styles. - Use text/vision models only
for ambiguous classification or structured descriptions. - Keep
confidence and human-review paths for uncertain results.

A Reel's global engagement does not prove local demand. Do not label
content as Jaipur-specific unless the source actually supports that
location. Celebrity/influencer appearances can be an inspiration signal,
not proof of product sales or exact brand identity.

### 5.5 Trend lifecycle

Represent a trend as a time-varying observation, not a permanent label.

Suggested states: - `EMERGING` - `RISING` - `PEAK` - `DECLINING` -
`DORMANT` - `SEASONAL`

Track: - First detected time. - Last observed time. - Observation
window. - Mention/search/sales growth. - Trend velocity and acceleration
where meaningful. - Source count and source diversity. -
Locality/category fit. - Confidence. - Freshness/expiry policy.

Use category-specific freshness windows. Fast-changing fashion signals
may need more frequent refresh than stable grocery categories. Do not
delete historical observations when a trend declines; preserve history
for evaluation and seasonal comparisons.

------------------------------------------------------------------------

## 6. Opportunity scoring and stock recommendation

These are two separate stages.

### 6.1 Product opportunity score

Estimate whether a product is worth considering for a specific shop.

Potential features: - Social trend momentum. - BazaarRadar local search
growth. - Enquiry/contact growth. - Shop's own sales momentum. -
Comparable shops' aggregated demand, if sample size and privacy
thresholds allow. - Seasonal/event relevance. - Location fit. - Shop
category/assortment fit. - Price-band fit. - Data freshness and source
reliability.

Illustrative score:

`OpportunityScore = weighted(LocalDemand, SalesMomentum, TrendMomentum, Seasonality, LocationFit, ShopFit, PriceFit, Confidence)`

The score is not a probability unless it is calibrated as one. Keep a
separate confidence measure. If social popularity is high but local
demand evidence is weak, show "emerging trend to watch", not "reorder
now".

### 6.2 Inventory and reorder calculation

Only after opportunity assessment, evaluate the shop's inventory.

Inputs: - Current stock. - Historical sales/demand. - Lead time. -
Minimum stock and minimum order quantity. - Supplier constraints if
available in the future. - Forecast horizon. - Seasonality and known
events. - Stockout periods and data quality.

A basic initial reorder point can use:

`ReorderPoint = ExpectedDemandDuringLeadTime + SafetyStock`

A simple initial suggested quantity can be based on target stock over a
review period minus usable stock, adjusted for pending orders if that
data exists. Do not generate an exact quantity when lead time, sales
history, or stock data is unreliable.

Important cases: - New product with no shop sales: no confident sales
forecast; use cautious opportunity/watchlist logic. - Stockout: recorded
sales may understate demand; identify stockout periods where possible. -
Stale inventory: ask shopkeeper to verify before a high-impact reorder
recommendation. - Seasonal item: forecast should account for the
relevant event window. - Basic Mode shop: no private stock-based reorder
recommendation.

### 6.3 Recommendation output contract

Each recommendation should contain: - Product/variant. - Recommendation
type: `WATCH`, `TEST_SMALL_QUANTITY`, `REORDER`, `REDUCE_REORDER`, or
`NO_ACTION`. - Opportunity score. - Confidence level. - Current stock
and forecast fields only for the authorized shopkeeper. - Suggested
quantity only when calculation is justified. - Evidence summary and time
window. - Key contributing signals. - Missing/stale data warnings. -
Model/rules version. - Generated timestamp. - Decision status and
decision timestamp.

The explanation should be based on stored features/evidence, not
invented by an LLM. An LLM may turn structured evidence into readable
language, but it must not create unsupported facts.

------------------------------------------------------------------------

## 7. Technology selection: SQL, statistics, ML, DL, LLM

Use the simplest reliable tool for each task.

  -------------------------------------------------------------------------------
  Problem                  Initial choice          Later option
  ------------------------ ----------------------- ------------------------------
  Nearby shop search       PostGIS                 Search optimization if scale
                                                   requires

  Product keyword search   PostgreSQL              Dedicated search engine if
                           full-text/trigram       needed
                           search                  

  Counts, growth,          SQL + Python statistics Streaming/advanced analytics
  aggregates                                       if volume requires

  Trend lifecycle          Statistical thresholds  ML anomaly/change-point models
                           and moving windows      

  Demand forecasting       Rules and baseline      XGBoost/LightGBM/time-series
                           averages                models

  Text                     Rules + catalogue       Embeddings/LLM for ambiguous
  normalization/category   aliases                 cases
  mapping                                          

  Image/video product      Not MVP                 Pretrained CV/DL models
  recognition                                      

  Similar-product matching Catalogue attributes    Image/text embeddings

  Explanation              Templates from          LLM summarization with
                           structured features     evidence constraints

  Customer/shop ranking    Transparent weighted    Learning-to-rank after enough
                           rules                   interaction labels
  -------------------------------------------------------------------------------

### 7.1 ML

Use ML when there is enough historical data and a measurable prediction
target: - Demand forecast. - Stockout risk. - Product opportunity
ranking. - Customer/shop ranking, later.

Start with baselines and compare them with ML. A complex model must beat
a simple baseline on held-out time periods before deployment.

### 7.2 Deep Learning / Computer Vision

Use DL for visual tasks: - Product/object detection. -
Clothing/style/colour/pattern classification. - Image embeddings and
similarity. - Selected-frame video analysis.

Do not train a custom vision model at the start. Begin with pretrained
models and a small, manually reviewed evaluation set.

### 7.3 LLM

Use LLMs selectively: - Normalize varied product descriptions. - Map
ambiguous captions/search phrases to catalogue concepts. - Extract
structured attributes from permitted text. - Summarize evidence and
explain recommendations. - Assist internal analyst workflows.

Do not use an LLM for: - Every customer search request. - Every database
aggregation. - Repeatedly analysing the same image/frame. - Directly
inventing demand forecasts or reorder quantities. - Making unsupported
claims about local culture or customer demographics.

### 7.4 Cost controls

-   Batch external data collection.
-   Deduplicate content before expensive processing.
-   Cache normalized classifications and embeddings.
-   Sample video frames.
-   Use small models first and escalate only on uncertainty.
-   Track API usage, model tokens, processing time, and cost per
    source/task.
-   Set per-provider quotas and daily/monthly budgets.
-   Retrain only when new data and evaluation justify it.
-   Prefer scheduled jobs over real-time processing where real-time is
    not needed.

------------------------------------------------------------------------

## 8. Data ingestion and provider reliability

### 8.1 Connector pattern

Each external provider should be behind its own connector with a common
internal interface.

A connector should handle: - Authentication and secret access. - Request
parameters and pagination. - Rate limits and quotas. - Timeouts. -
Retryable vs non-retryable errors. - Response validation. -
Normalization. - Provider-specific attribution and retention rules. -
Last-success timestamp and health status.

Do not let provider-specific response formats leak throughout the
recommendation engine.

### 8.2 Failure handling

-   Use bounded retries with exponential backoff and jitter for
    transient failures.
-   Respect provider rate-limit reset instructions.
-   Do not endlessly retry invalid credentials, forbidden access, or
    malformed requests.
-   Store failed job metadata and error category.
-   Use a dead-letter/failure queue for jobs that exceed retry limits.
-   Alert on repeated failures or quota exhaustion.
-   Continue with first-party and other healthy sources when one
    provider is unavailable.
-   Use cached/last-known observations only with an explicit stale-data
    marker.
-   Never present stale data as current.

### 8.3 Observation provenance

Every external observation should preserve: - Provider/source
identifier. - Source record identifier or permitted reference. -
Observed/published time when available. - Fetched time. - Geographic
scope and how it was established. - Product/category mapping
confidence. - Processing/model version. - Freshness status. -
Permission/retention classification where needed.

------------------------------------------------------------------------

## 9. Data model impact --- proposed additions, not approved migrations

The current proposed database design v1.1 has 14 core tables. It already
covers users, shops, memberships, categories, products, variants, shop
listings, inventory, inventory events, sales, enquiries, recommendation
runs, and recommendation items.

Do not add all future tables immediately. First implement and validate
the core customer/shopkeeper workflows.

### 9.1 Existing tables that support the first version

  -----------------------------------------------------------------------
  Existing table                      Role in intelligence
  ----------------------------------- -----------------------------------
  `shops`                             Location, shop status,
                                      Basic/Intelligence participation

  `shop_categories`                   Shop segment

  `products` / `product_variants`     Canonical product and variant
                                      catalogue

  `shop_product_listings`             Public shop-product presence,
                                      including Basic Mode

  `inventory`                         Private stock and price inputs for
                                      Intelligence Mode

  `inventory_events`                  Stock change history

  `sales_records`                     Historical demand signal

  `enquiries`                         Purchase-intent signal

  `recommendation_runs`               Recommendation generation history

  `recommendation_items`              Per-product recommendation and
                                      shopkeeper decision
  -----------------------------------------------------------------------

### 9.2 Future data entities to evaluate

These are conceptual entities for later design review, not instructions
to create migrations now:

-   `customer_activity_events`: search, view, filter, shop view, contact
    click.
-   `trend_observations`: time-stamped observations from each source.
-   `trend_entities`: canonical trend/product/style concepts.
-   `trend_entity_mappings`: map provider terms/hashtags/labels to
    catalogue concepts.
-   `market_segments`: locality/category/price-band segments.
-   `demand_aggregates`: privacy-aware aggregated demand by product,
    time, and geography.
-   `data_source_runs`: connector execution status, quota, and
    freshness.
-   `recommendation_feature_snapshots`: features used for each
    recommendation run.
-   `recommendation_feedback`: richer accept/ignore/modify/reject and
    outcome feedback, if existing fields become insufficient.
-   `model_evaluations`: model version, evaluation window, metrics, and
    baseline comparison.

Before adding a table, check whether an existing table or a derived
query already solves the problem. Avoid storing duplicate facts without
a clear reason.

### 9.3 Important schema review items

The current v1.1 design is proposed and must be reviewed before
migrations. In particular: - Confirm how inventory references a
shop-product listing and enforce the intended relationship. - Confirm
public price and stock visibility at both shop and listing/inventory
levels. - Ensure public customer APIs never expose purchase price, exact
private stock, or sales history. - Decide whether customer activity
needs a dedicated event table or an event pipeline before implementing
analytics. - Define product alias/normalization support before relying
on external trend matching. - Preserve historical recommendation runs
and decisions.

------------------------------------------------------------------------

## 10. Recommendation refresh and scheduling

Different data types need different refresh schedules.

  -----------------------------------------------------------------------
  Data/task                           Initial schedule concept
  ----------------------------------- -----------------------------------
  Customer search/activity            Frequent batch or near-real-time
  aggregation                         aggregation based on volume

  Shop inventory verification         On shopkeeper update; stale checks
                                      periodically

  Sales aggregates                    Daily

  External search/social provider     Provider quota and freshness
  pulls                               dependent

  Weather/event context               Daily or provider-appropriate
                                      schedule

  Trend lifecycle recalculation       Daily initially; more often only if
                                      justified

  Shop recommendations                Daily/weekly or after meaningful
                                      data changes

  Model retraining                    Periodic and evidence-based, not
                                      every data refresh
  -----------------------------------------------------------------------

Schedules are starting proposals, not fixed promises. Actual frequency
should follow provider limits, customer value, and cost.

Each generated recommendation must record the data window and generation
time. If inputs are too old or missing, suppress the recommendation or
show a low-confidence watchlist rather than presenting false precision.

------------------------------------------------------------------------

## 11. Feedback loop and model improvement

For each recommendation: 1. Save the generated recommendation and its
input feature snapshot/version. 2. Shopkeeper can accept, ignore,
modify, or reject it. 3. If possible, record the reason for the
decision. 4. Later compare the recommendation with actual sales, stock
movement, and stockout outcomes. 5. Evaluate forecast error and
recommendation usefulness. 6. Compare new model versions with a simple
baseline. 7. Roll out a new model only when it improves results without
unacceptable regressions.

Acceptance alone does not prove that a recommendation was correct.
Actual outcomes and the reason for ignoring/rejecting are important.

Suggested evaluation metrics: - Forecast: MAE/WAPE or other suitable
error metrics. - Stock: stockout rate, excess stock, inventory
turnover. - Recommendations: acceptance/modify rate, realized sales,
usefulness feedback. - Customer discovery: search-to-product-view,
enquiry/contact conversion, zero-result rate, stale listing rate.

Avoid optimizing only for clicks. Clicks can rise while actual customer
satisfaction or shopkeeper outcomes get worse.

------------------------------------------------------------------------

## 12. Privacy, security, and trust requirements

Detailed security design will be a separate document, but these are
architectural requirements from day one:

-   Collect only data needed for defined features.
-   Give clear notice and suitable consent/permission controls.
-   Do not collect precise location continuously by default.
-   Use aggregation and minimum group-size thresholds before showing
    locality-level demand insights.
-   Do not expose an individual customer's search history to shops.
-   Do not expose one shop's private inventory, sales, purchase price,
    or recommendations to another shop.
-   Do not expose customer personal data in market reports.
-   Apply retention/deletion policies to event and provider data.
-   Respect external provider terms, licences, API policies, and
    applicable law.
-   Keep API keys/secrets out of source code and logs.
-   Audit access to sensitive shop/business data.
-   Separate public listing APIs from private shopkeeper intelligence
    APIs.

------------------------------------------------------------------------

## 13. Sponsored shops and monetization

**MVP decision: Sponsored shops are out of scope.**

First establish useful organic customer search and trustworthy shop
ranking.

Future sponsored placement may be introduced only if: - Sponsored
results are visibly labelled. - Paid placement is separate from organic
relevance. - Product match and basic eligibility remain mandatory. - A
paid shop cannot falsely appear available or verified. - Customers can
distinguish sponsored and organic results. - Ranking and advertising
performance are measured separately.

Do not add sponsored ranking logic to the initial customer discovery
algorithm.

------------------------------------------------------------------------

## 14. Phased development roadmap

### Phase 0 --- Product and data foundation

-   Finalize product catalogue and variants.
-   Finalize shop categories and location.
-   Finalize Basic Mode and Intelligence Mode rules.
-   Finalize public listing and private inventory boundaries.
-   Review Database Design v1.1 before migrations.

**Exit condition:** Product, shop, listing, inventory, and visibility
workflows are clearly defined.

### Phase 1 --- Working shop and catalogue foundation

-   Shop registration and shop membership.
-   Product/category/variant catalogue.
-   Basic Mode public product listings.
-   Intelligence Mode inventory and sales entry.
-   Inventory freshness and verification.
-   Seed realistic test data.

**Exit condition:** Multiple shops can list the same product, and
private data remains private.

### Phase 2 --- Customer Discovery MVP

-   Product search and catalogue matching.
-   Nearby shop search using PostGIS.
-   Public price/availability rules.
-   Organic shop ranking using transparent rules.
-   Shop profile and contact/enquiry.
-   Search result freshness indicators.

**Exit condition:** A customer can search a product and find relevant
nearby shops without seeing private information.

### Phase 3 --- First-party customer intelligence

-   Define event taxonomy.
-   Capture search, view, filter, shop-view, and enquiry events.
-   Aggregate by product/category/locality/time.
-   Deduplicate and filter noisy activity.
-   Build basic demand dashboards/queries.

**Exit condition:** BazaarRadar can report genuine aggregated interest
without exposing individual customer histories.

### Phase 4 --- Rule-based Retail Intelligence

-   Shop eligibility checks.
-   Sales and inventory aggregates.
-   Local demand indicators.
-   Product opportunity scoring.
-   Basic reorder point and cautious quantity suggestions.
-   Recommendation explanation and feedback.

**Exit condition:** A shopkeeper can understand why a product is
suggested and provide feedback.

### Phase 5 --- External trend connectors

-   Select one provider at a time.
-   Verify official API access, terms, quota, and costs.
-   Build connector, scheduler, validation, retries, and provenance.
-   Normalize external terms to the catalogue.
-   Add freshness and source confidence.
-   Start with one reliable source rather than many integrations.

**Exit condition:** External signals enrich the engine but no single
provider is a critical dependency.

### Phase 6 --- Seasonal and local context

-   Festival/event calendar.
-   Weather signals where useful.
-   Locality/category seasonality.
-   Validate context against historical local outcomes.

**Exit condition:** Context improves measured recommendations rather
than merely adding descriptive labels.

### Phase 7 --- ML forecasting and ranking

-   Build baseline datasets.
-   Define prediction targets and time-based train/test splits.
-   Compare simple baselines with XGBoost/LightGBM or suitable
    forecasting models.
-   Track model version and evaluation.
-   Deploy only when results beat baseline.

**Exit condition:** ML improves forecasting or ranking on unseen time
periods.

### Phase 8 --- Visual trend intelligence

-   Confirm permitted image/video sources.
-   Sample frames.
-   Use pretrained CV models and embeddings.
-   Manually review a validation sample.
-   Map detected styles/products to canonical catalogue entities.
-   Measure false positives and processing cost.

**Exit condition:** Visual insights are accurate enough to help and
cost-effective.

### Phase 9 --- Advanced personalization and monetization

-   Customer personalization with controls.
-   More advanced ranking.
-   Sponsored placements, separately labelled and evaluated.
-   Supplier/purchase planning only if product direction requires it.

------------------------------------------------------------------------

## 15. What to build first --- exact starting sequence

Do not start with Instagram, custom model training, or a large
recommendation formula.

Start in this order:

1.  **Confirm product catalogue and shop listing model.** A product must
    be independent of a shop; a shop can list it without inventory.
2.  **Confirm shop modes and data permissions.** Basic shops can list
    products; Intelligence shops can provide private stock/sales data.
3.  **Build catalogue and shop/listing backend.**
4.  **Build inventory and sales recording for Intelligence Mode.**
5.  **Build customer search and nearby shop discovery.**
6.  **Capture customer activity events.**
7.  **Create aggregated local demand queries.**
8.  **Build a simple, explainable opportunity score.**
9.  **Add basic inventory/reorder rules.**
10. **Add external trend sources one by one after verifying access.**
11. **Introduce ML/DL only after collecting and evaluating enough
    data.**

### First concrete milestone

A complete small workflow should work:

-   Three shops in one locality list the same product.
-   One shop uses Basic Mode and has no inventory.
-   Two shops use Intelligence Mode and maintain stock/sales.
-   A customer searches for that product and sees the relevant shops
    with honest price/availability freshness.
-   Search and enquiry events are aggregated.
-   The Intelligence Mode shop receives a basic local-demand insight.
-   The shopkeeper can accept, ignore, or modify a recommendation.
-   The system preserves the recommendation and later compares it with
    actual outcomes.

This workflow validates the core BazaarRadar ecosystem before advanced
AI is added.

------------------------------------------------------------------------

## 16. Decisions still open

These decisions need review before implementation; this document does
not silently approve them:

1.  Finalize Database Design v1.1 and its proposed 14-table structure.
2.  Decide whether customer search activity is stored in PostgreSQL
    initially or sent through a dedicated event pipeline.
3.  Define product catalogue alias and duplicate-resolution workflow.
4.  Define minimum data sufficiency rules for shop recommendations.
5.  Define locality aggregation thresholds and location precision.
6.  Select the first external data provider only after verifying
    official access and cost.
7.  Define exact shop ranking weights and customer filters.
8.  Define recommendation refresh frequency based on actual usage.
9.  Decide whether confirmed purchase feedback can be captured reliably.
10. Keep sponsored shops out of MVP.

------------------------------------------------------------------------

## 17. Final architecture decision

BazaarRadar should be built as a **local-first, multi-signal retail
intelligence platform** with two connected engines:

-   Customer Discovery Engine: find relevant products and shops.
-   Retail Intelligence Engine: identify local opportunities and guide
    shop inventory decisions.

The initial implementation should be based on PostgreSQL/PostGIS,
transparent rules, SQL aggregates, and first-party data. ML should be
introduced for measurable forecasting/ranking problems after sufficient
data exists. DL/CV should be reserved for visual product/style
understanding. LLMs should handle selective language understanding and
evidence-based explanations, not replace deterministic calculations.

**The first development target is not an AI model. It is a working data
loop connecting shops, products, customers, searches, enquiries, sales,
and inventory.** Once that loop produces reliable data, advanced
recommendations become both more accurate and more defensible.
