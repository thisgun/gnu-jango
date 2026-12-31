"""The merchandised shop home: what a theme needs beyond the plain type lists of ``/shop/home``.

* ``shortcuts`` - root categories that have something to sell, each with its best-selling product.
* ``best``      - the popular products (type 4) ranked by published reviews, when enough have any.
* ``shelves``   - the recommended (2) and new (3) products, with a tab per category that fills a row.
* ``reviews``   - the newest published review of each product.

Sections list product ids; every product is sent once in ``products``.
"""

from django.db.models import Avg, Count, OuterRef, Prefetch, Q, Subquery

from gnu_jango.shop.models import ShopCategory, ShopReview
from gnu_jango.shop.shop_display import home_display

from .shop_common import on_sale_products, product_thumbnail_url
from .shop_reviews import review_payload

SHORTCUT_LIMIT = 6
SHORTCUT_IMAGE_WIDTH = 240
BEST_RANKED_COUNT = 5  # one large card and four small ones fill the grid
BEST_UNRANKED_COUNT = 4
BEST_IMAGE_WIDTH = 800
SHELF_TYPES = (2, 3)
SHELF_COUNT = 12
SHELF_TAB_LIMIT = 3
SHELF_TAB_MINIMUM = 4  # a category that cannot fill one row gets no tab
REVIEW_LIMIT = 8
# Cards never show these, and one description can be larger than all the cards together.
LONG_FIELDS = {"it_content": "", "it_explan": "", "it_head_html": "", "it_tail_html": "", "it_info_items": []}


def _in_category(ca_id):
    from .v1_shop import category_tree_member_q

    return category_tree_member_q(ca_id)


def _type_products(number):
    return on_sale_products().filter(**{f"it_type{number}": "1"})


def _admin_order(queryset):
    from .v1_shop import shop_product_ordering

    return queryset.order_by(*shop_product_ordering())


def _shortcuts(roots):
    shortcuts = []
    for root in roots:
        if len(shortcuts) == SHORTCUT_LIMIT:
            break
        product = (
            on_sale_products().filter(_in_category(root.ca_id)).order_by("-it_sum_qty", "-it_use_cnt", "it_id").first()
        )
        if product:
            shortcuts.append({
                "ca_id": root.ca_id,
                "ca_name": root.ca_name,
                "it_id": product.it_id,
                "image_url": product_thumbnail_url(product, SHORTCUT_IMAGE_WIDTH),
            })
    return shortcuts


def _best():
    published = Q(reviews__is_confirm="1")
    ranked = list(
        _type_products(4)
        .annotate(published_count=Count("reviews", filter=published), published_avg=Avg("reviews__is_score", filter=published))
        .filter(published_count__gt=0)
        .order_by("-published_count", "-published_avg", "it_id")
        .values_list("pk", "published_count", "published_avg")[:BEST_RANKED_COUNT]
    )
    if len(ranked) == BEST_RANKED_COUNT:
        return {"is_ranked": True, "items": [
            {"it_id": pk, "review_count": count, "review_avg": round(float(average), 1)} for pk, count, average in ranked
        ]}
    ids = _admin_order(_type_products(4)).values_list("pk", flat=True)[:BEST_UNRANKED_COUNT]
    return {"is_ranked": False, "items": [{"it_id": pk, "review_count": 0, "review_avg": 0} for pk in ids]}


def _shelf(number, roots):
    products = _type_products(number)
    slots = list(products.order_by().values_list("category_id", "category2_id", "category3_id"))
    totals = [(root, sum(any((ca_id or "").startswith(root.ca_id) for ca_id in row) for row in slots)) for root in roots]
    filled = [root for root, total in sorted(totals, key=lambda row: -row[1]) if total >= SHELF_TAB_MINIMUM][:SHELF_TAB_LIMIT]
    # A single category would repeat the "all" tab.
    tabs = [("", "모두", products)]
    if len(filled) > 1:
        tabs += [(root.ca_id, root.ca_name, products.filter(_in_category(root.ca_id))) for root in filled]
    shelf = [
        {"ca_id": ca_id, "name": name, "items": list(_admin_order(rows).values_list("pk", flat=True)[:SHELF_COUNT])}
        for ca_id, name, rows in tabs
    ]
    return [tab for tab in shelf if tab["items"]]


def _reviews():
    published = ShopReview.objects.filter(is_confirm="1")
    newest = published.filter(product_id=OuterRef("product_id")).order_by("-is_time", "-pk").values("pk")[:1]
    rows = (
        published.filter(pk=Subquery(newest), product__in=on_sale_products())
        .select_related("product")
        .order_by("-is_time", "-pk")[:REVIEW_LIMIT]
    )
    return [review_payload(row) for row in rows]


def _products(ids, large_id):
    from .v1_shop import category_item_count, product_cards, product_payload

    categories = ShopCategory.objects.annotate(item_count=category_item_count())
    rows = product_cards(on_sale_products().filter(pk__in=ids)).select_related(None)
    products = {}
    for product in rows.prefetch_related(Prefetch("category", queryset=categories)):
        payload = {**product_payload(product), **LONG_FIELDS}
        if product.pk == large_id:
            payload["image_url"] = product_thumbnail_url(product, BEST_IMAGE_WIDTH)
        products[product.pk] = payload
    return products


def shop_shelves_data(_request):
    roots = list(ShopCategory.objects.filter(ca_use=True, ca_parent="").order_by("ca_order", "ca_id"))
    display = home_display()
    best = _best() if display["type4"]["use"] else {"is_ranked": False, "items": []}
    shelves = {f"type{number}": _shelf(number, roots) if display[f"type{number}"]["use"] else [] for number in SHELF_TYPES}
    ids = {row["it_id"] for row in best["items"]}
    ids.update(pk for shelf in shelves.values() for tab in shelf for pk in tab["items"])
    return {
        "shortcuts": _shortcuts(roots),
        "best": best,
        "shelves": shelves,
        "reviews": _reviews(),
        "products": _products(ids, best["items"][0]["it_id"] if best["is_ranked"] else None),
    }
