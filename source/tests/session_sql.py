"""Run from root with python -m tests.session_sql. All writes roll back."""
from contextlib import nullcontext
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException
from backend.core.database import db_manager
from backend.controllers import auth_controller as auth, cart_controller as cart, order_controller as orders
from backend.models.schemas import RegisterDTO, LoginDTO, CartUpsertDTO, CartQtyPatchDTO, OrderCreateDTO, PostPurchaseUpsellDTO


def expect(status, fn, *args):
    try:
        fn(*args)
    except HTTPException as exc:
        assert exc.status_code == status, exc.status_code
    else:
        raise AssertionError(status)


def exercise(conn):
    def register():
        return auth.register(RegisterDTO(username=uuid4().hex, password="Test-123456", full_name="Session test"))

    first, second = register(), register()
    a, b = [auth.current_user("Bearer " + x["token"]) for x in (first, second)]
    aid, bid = a["CustomerId"], b["CustomerId"]
    expect(401, auth.current_user, None)
    expect(403, cart.own_cart, aid, b)
    cart.own_cart(aid, a)
    sku, price = conn.cursor().execute("SELECT TOP 1 StockCode, UnitPriceGBP FROM dbo.Products WHERE IsActive=1 AND IsAddon=0 AND UnitPriceGBP>0").fetchone()
    item = CartUpsertDTO(stock_code=sku)
    cart.upsert_cart_item(aid, item)
    assert not cart.get_cart(bid)["items"]
    cart.upsert_cart_item(bid, item)
    auth.logout(first["token"])
    expect(401, auth.current_user, first["token"])
    again = auth.login(LoginDTO(username=a["Username"], password="Test-123456"))
    assert again["user"]["CustomerId"] == aid
    assert cart.get_cart(aid)["items"][0]["Quantity"] == 1
    cart.update_cart_qty(aid, sku, CartQtyPatchDTO(quantity=0))
    assert not cart.get_cart(aid)["items"]
    cart.upsert_cart_item(aid, item)
    cart.upsert_cart_item(aid, item)
    dto = OrderCreateDTO(customer_id=aid, items=[dict(stockCode=sku, price=float(price), qty=1)])
    expect(403, orders.create_order, dto, b)
    expect(409, orders.create_order, dto, a)
    dto.items[0].qty = 2
    result = orders.create_order(dto, a)
    assert result["total_gbp"] == float(price * 2)
    expect(409, orders.create_order, dto, a)
    expect(403, orders.get_order, result["order_code"], b)
    assert not cart.get_cart(aid)["items"] and cart.get_cart(bid)["items"]
    assert auth.current_user(again["token"])["PriorOrders"] == 1
    addon = conn.cursor().execute("SELECT TOP 1 StockCode FROM dbo.Products WHERE IsActive=1 AND IsAddon=1").fetchone()[0]
    offer = PostPurchaseUpsellDTO(addon_stock_code=addon)
    expect(403, orders.post_purchase_upsell, result["order_code"], offer, b)
    updated = orders.post_purchase_upsell(result["order_code"], offer, a)["order"]
    expect(400, orders.post_purchase_upsell, result["order_code"], offer, a)
    assert auth.current_user(again["token"])["PriorAvgSpend"] == float(updated["TotalGBP"])


if __name__ == "__main__":
    with db_manager.connection() as connection:
        assert not connection.autocommit

        class Transaction:
            cursor = connection.cursor
            def commit(self):
                pass

        try:
            with patch.object(db_manager, "connection", return_value=nullcontext(Transaction())):
                exercise(connection)
        finally:
            connection.rollback()
            print("Rolled back")
    print("Session SQL OK")
