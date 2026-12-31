"""The merchandised shop home: category shortcuts, the ranked best list, tabbed shelves and reviews."""

from django.core.cache import cache
from django.db import connection
from django.test import TestCase, override_settings
from django.test.utils import CaptureQueriesContext

from gnu_jango.config import config as site_config
from gnu_jango.config.models import Config
from gnu_jango.shop.models import ShopCategory, ShopProduct, ShopReview

LOCMEM = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "shop-shelves-tests"}}
URL = "/api/v1/shop/home/shelves"


@override_settings(DEBUG=True, CACHES=LOCMEM)
class ShopHomeShelvesTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        site_config.clear()
        self.addCleanup(site_config.clear)
        self.desk = ShopCategory.objects.create(ca_id="10", ca_name="데스크", ca_order=1)
        self.pen = ShopCategory.objects.create(ca_id="1010", ca_name="펜", ca_parent="10", ca_order=1)
        self.kitchen = ShopCategory.objects.create(ca_id="20", ca_name="주방", ca_order=2)
        self.empty = ShopCategory.objects.create(ca_id="30", ca_name="빈 분류", ca_order=3)

    def product(self, it_id, category, **values):
        return ShopProduct.objects.create(
            it_id=it_id, it_name=f"상품 {it_id}", category=category, it_price=1000, **{"it_use": "1", **values}
        )

    def review(self, product, score=5, confirm="1"):
        return ShopReview.objects.create(
            product=product, is_name="손님", is_score=score, is_subject="좋아요", is_content="<p>글</p>", is_confirm=confirm
        )

    def data(self):
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200, response.content[:500])
        self.assertEqual(response["Cache-Control"], "no-store, private")
        return response.json()["data"]

    def test_shortcuts_skip_empty_categories_and_show_the_best_selling_product(self):
        self.product("a", self.desk, it_sum_qty=1)
        top = self.product("b", self.pen, it_sum_qty=9)
        self.product("c", self.pen, it_sum_qty=99, it_use="0")
        self.product("d", self.kitchen)

        shortcuts = self.data()["shortcuts"]

        self.assertEqual([row["ca_name"] for row in shortcuts], ["데스크", "주방"])
        self.assertEqual(shortcuts[0]["it_id"], top.it_id)

    def test_a_switched_off_category_gives_no_shortcut_or_products(self):
        self.product("a", self.desk, it_type2="1")
        ShopCategory.objects.filter(pk="10").update(ca_use=False)
        data = self.data()
        self.assertEqual(data["shortcuts"], [])
        self.assertEqual(data["products"], {})

    def test_best_ranks_by_published_reviews(self):
        products = [self.product(f"p{index}", self.desk, it_type4="1", it_order=index) for index in range(6)]
        for index, product in enumerate(products[1:], start=1):
            for _ in range(index):
                self.review(product)
        for _ in range(9):
            self.review(products[0], confirm="0")

        best = self.data()["best"]

        self.assertTrue(best["is_ranked"])
        self.assertEqual([row["it_id"] for row in best["items"]], ["p5", "p4", "p3", "p2", "p1"])
        self.assertEqual(best["items"][0]["review_count"], 5)
        self.assertEqual(best["items"][0]["review_avg"], 5.0)

    def test_best_keeps_the_admin_order_when_too_few_products_have_reviews(self):
        for index in range(6):
            self.product(f"p{index}", self.desk, it_type4="1", it_order=10 - index)
        self.review(ShopProduct.objects.get(pk="p0"))

        best = self.data()["best"]

        self.assertFalse(best["is_ranked"])
        self.assertEqual([row["it_id"] for row in best["items"]], ["p5", "p4", "p3", "p2"])

    def test_a_shelf_has_a_tab_for_each_category_that_fills_a_row(self):
        for index in range(5):
            self.product(f"k{index}", self.kitchen, it_type2="1")
        for index in range(4):
            self.product(f"d{index}", self.pen, it_type2="1")
        few = ShopCategory.objects.create(ca_id="40", ca_name="문구", ca_order=4)
        for index in range(3):
            self.product(f"f{index}", few, it_type2="1")

        shelf = self.data()["shelves"]["type2"]

        self.assertEqual([tab["name"] for tab in shelf], ["모두", "주방", "데스크"])
        self.assertEqual(len(shelf[0]["items"]), 12)
        self.assertEqual(sorted(shelf[2]["items"]), ["d0", "d1", "d2", "d3"])

    def test_products_listed_through_an_additional_category_count_for_it(self):
        for index in range(4):
            self.product(f"k{index}", self.kitchen, it_type2="1", category2=self.pen)

        data = self.data()

        self.assertEqual([row["ca_name"] for row in data["shortcuts"]], ["데스크", "주방"])
        self.assertEqual([(tab["name"], len(tab["items"])) for tab in data["shelves"]["type2"]], [("모두", 4), ("데스크", 4), ("주방", 4)])

    def test_one_category_needs_no_tabs(self):
        for index in range(4):
            self.product(f"k{index}", self.kitchen, it_type3="1")
        self.assertEqual([tab["name"] for tab in self.data()["shelves"]["type3"]], ["모두"])

    def test_a_section_switched_off_in_admin_is_empty(self):
        for index in range(4):
            self.product(f"k{index}", self.kitchen, it_type2="1", it_type4="1")
        Config.objects.update_or_create(name="de_type2_list_use", defaults={"value": "0"})
        Config.objects.update_or_create(name="de_type4_list_use", defaults={"value": "0"})
        site_config.clear()
        cache.clear()
        data = self.data()
        self.assertEqual(data["shelves"]["type2"], [])
        self.assertEqual(data["best"]["items"], [])

    def test_reviews_show_the_newest_published_one_of_each_product(self):
        first, second = self.product("a", self.desk), self.product("b", self.kitchen)
        hidden = self.product("c", self.kitchen, it_use="0")
        self.review(first)
        newest = self.review(first)
        self.review(first, confirm="0")
        other = self.review(second)
        self.review(hidden)
        self.assertEqual([row["is_id"] for row in self.data()["reviews"]], [str(other.pk), str(newest.pk)])

    def test_products_are_sent_once_and_without_their_long_descriptions(self):
        for index in range(4):
            self.product(f"k{index}", self.kitchen, it_type2="1", it_type3="1", it_type4="1", it_content="<p>긴 설명</p>")
        products = self.data()["products"]
        self.assertEqual(sorted(products), ["k0", "k1", "k2", "k3"])
        self.assertEqual(products["k0"]["it_content"], "")
        self.assertEqual(products["k0"]["it_price"], 1000)

    def test_query_count_does_not_grow_with_the_products(self):
        def queries():
            cache.clear()
            with CaptureQueriesContext(connection) as captured:
                self.data()
            return len(captured)

        for index in range(4):
            self.product(f"k{index}", self.kitchen, it_type2="1")
        queries()  # warms the settings caches
        before = queries()
        for index in range(4, 12):
            self.product(f"k{index}", self.kitchen, it_type2="1")
        self.assertEqual(queries(), before)
