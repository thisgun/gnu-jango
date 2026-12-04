import json

from django.db import migrations


CATEGORY_GROUPS = (
    ("10", "데스크"),
    ("20", "주방"),
    ("30", "문구"),
    ("40", "리빙"),
    ("50", "티 & 커피"),
    ("60", "침구 & 홈텍스타일"),
    ("70", "가방 & 잡화"),
    ("80", "기프트 & 패키지"),
    ("90", "뷰티 & 케어"),
    ("a0", "반려 생활"),
)
PRODUCT_CATEGORY_INDEXES = (2, 0, 0, 0, 4, 4)
EXPECTED_PRODUCT_IMAGES = {
    f"SAMPLE2ab3cdb40{number}": f"/sample-data/product-0{number}.webp"
    for number in range(1, 7)
}


def _base36(value):
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    if value < 36:
        return digits[value].rjust(2, "0")
    return digits[value // 36] + digits[value % 36]


def _free_category_id(categories, root_id):
    taken = set(categories.filter(ca_id__startswith=root_id).values_list("ca_id", flat=True))
    for value in range(36, 36 * 36):
        candidate = root_id + _base36(value)
        if candidate not in taken:
            return candidate
    return None


def add_demo_shop_categories(apps, schema_editor):
    db = schema_editor.connection.alias
    settings = apps.get_model("config", "Config").objects.using(db)
    categories = apps.get_model("shop", "ShopCategory").objects.using(db)
    products = apps.get_model("shop", "ShopProduct").objects.using(db)

    row = settings.select_for_update().filter(name="g5_sample_data_manifest_v1").first()
    if row is None:
        return
    try:
        manifest = json.loads(row.value)
    except (TypeError, ValueError):
        return
    if not isinstance(manifest, dict) or manifest.get("version") != 1:
        return
    tracked_categories = manifest.get("categories")
    tracked_products = manifest.get("products")
    if not isinstance(tracked_categories, list) or not isinstance(tracked_products, list):
        return

    root_id = "z0"
    root = categories.select_for_update().filter(
        pk=root_id, ca_name="데모 스토어", ca_parent="", ca_use=True,
    ).first()
    if root is None or root_id not in tracked_categories:
        return

    product_ids = list(EXPECTED_PRODUCT_IMAGES)
    if (
        not all(product_id in tracked_products for product_id in product_ids)
        or products.filter(pk__in=product_ids, category_id=root_id).count() != len(product_ids)
    ):
        return
    for product_id, image_url in EXPECTED_PRODUCT_IMAGES.items():
        if not products.filter(pk=product_id, image_url=image_url).exists():
            return

    category_slots = manifest.get("shop_category_slots")
    if not isinstance(category_slots, dict):
        category_slots = {}
    category_slots = {str(slot): category_id for slot, category_id in category_slots.items()}
    category_slots["1"] = root_id
    tracked_ids = set(tracked_categories)

    for index, (suffix, name) in enumerate(CATEGORY_GROUPS):
        slot = str(index + 2)
        category_id = category_slots.get(slot)
        category = categories.select_for_update().filter(pk=category_id).first() if category_id else None
        matches = (
            category is not None
            and category.pk in tracked_ids
            and category.ca_parent == root_id
            and category.ca_name == name
            and category.ca_use
        )
        if not matches:
            category_id = root_id + suffix
            category = categories.select_for_update().filter(pk=category_id).first()
            matches = (
                category is not None
                and category.pk in tracked_ids
                and category.ca_parent == root_id
                and category.ca_name == name
                and category.ca_use
            )
        if not matches:
            matching_tracked = categories.select_for_update().filter(
                pk__in=tracked_ids, ca_parent=root_id, ca_name=name, ca_use=True,
            ).order_by("ca_order", "ca_id").first()
            if matching_tracked is not None:
                category = matching_tracked
            else:
                proposed_id = root_id + suffix
                if categories.filter(pk=proposed_id).exists():
                    proposed_id = _free_category_id(categories, root_id)
                if proposed_id is None:
                    return
                category = categories.create(
                    ca_id=proposed_id, ca_parent=root_id, ca_name=name, ca_order=index + 1, ca_use=True,
                )
                tracked_categories.append(category.pk)
                tracked_ids.add(category.pk)

        category_slots[slot] = category.pk

    product_category_ids = [
        category_slots[str(index + 2)]
        for index, _group in enumerate(CATEGORY_GROUPS)
    ]
    for number, product_id in enumerate(product_ids):
        target_id = product_category_ids[PRODUCT_CATEGORY_INDEXES[number]]
        products.filter(
            pk=product_id, category_id=root_id, category2__isnull=True, category3__isnull=True,
        ).update(category2_id=target_id)

    manifest["categories"] = tracked_categories
    manifest["shop_category_slots"] = category_slots
    row.value = json.dumps(manifest, ensure_ascii=False)
    row.save(update_fields=["value"])


class Migration(migrations.Migration):
    dependencies = [("config", "0007_set_demo_shop_hero_banners")]

    operations = [migrations.RunPython(add_demo_shop_categories, migrations.RunPython.noop)]
