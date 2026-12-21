"""Repository truy xuất ModelVersions, CrossSellPredictions, Recommendations & Views."""

from __future__ import annotations

from typing import Optional
from backend.core.database import db_manager


class PredictionRepository:
    def list_models(self) -> list[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT ModelName, VersionTag, ArtifactPath, MetricName,
                       CAST(MetricValue AS FLOAT) AS MetricValue, IsActive
                FROM dbo.ModelVersions
                ORDER BY ModelVersionId
                """
            )
            return db_manager.rows_to_dicts(cur)

    def log_prediction(
        self,
        customer_id: Optional[int],
        flow_type: str,
        country: str,
        is_peak_season: bool,
        result: dict,
    ) -> Optional[int]:
        if not db_manager.is_connected:
            return None
        try:
            with db_manager.connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """
                    INSERT INTO dbo.CrossSellPredictions
                        (CustomerId, FlowType, MainSpendGBP, Country, IsPeakSeason,
                         PBbuyTwoPart, EAmtTwoPartGBP, ExpectedTwoPart, TobitPredGBP, OlsPredGBP, MatrixCell)
                    OUTPUT INSERTED.PredictionId
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    customer_id,
                    flow_type,
                    result["main_spend_gbp"],
                    country,
                    int(is_peak_season),
                    result["p_buy"],
                    result["e_amt"],
                    result["expected_addon"],
                    result["tobit_pred"],
                    result["ols_pred"],
                    result["cell_key"],
                )
                pred_id = int(cur.fetchone()[0])

                for rank, rec in enumerate(result["recommendations"], start=1):
                    cur.execute("SELECT ProductId FROM dbo.Products WHERE StockCode = ?", rec["stockCode"])
                    row = cur.fetchone()
                    if row:
                        cur.execute(
                            """
                            INSERT INTO dbo.CrossSellRecommendations
                                (PredictionId, ProductId, RankOrder, PredictedProb)
                            VALUES (?, ?, ?, ?)
                            """,
                            pred_id, int(row[0]), rank, rec["prob"],
                        )
                conn.commit()
                return pred_id
        except Exception:
            return None

    def record_feedback(
        self,
        customer_id: int,
        prediction_id: int,
        stock_code: str,
        is_clicked: bool,
        is_accepted: bool,
    ) -> bool:
        if not db_manager.is_connected:
            return False
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                UPDATE r
                SET IsClicked = CASE WHEN ? = 1 THEN 1 ELSE r.IsClicked END,
                    IsAccepted = CASE WHEN ? = 1 THEN 1 ELSE r.IsAccepted END,
                    RespondedAt = SYSDATETIME()
                FROM dbo.CrossSellRecommendations r
                INNER JOIN dbo.Products p ON p.ProductId = r.ProductId
                INNER JOIN dbo.CrossSellPredictions cp ON cp.PredictionId = r.PredictionId
                WHERE cp.CustomerId = ? AND r.PredictionId = ? AND p.StockCode = ?
                """,
                int(is_clicked), int(is_accepted), customer_id, prediction_id, stock_code,
            )
            updated = cur.rowcount > 0
            conn.commit()
        return updated

    def get_matrix_performance(self) -> list[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute("SELECT * FROM dbo.vw_CrossSellPerformanceByCell ORDER BY MatrixCell")
            return db_manager.rows_to_dicts(cur)


prediction_repo = PredictionRepository()
