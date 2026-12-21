"""
Refactored Verification Pipeline (v2) cho đề tài ML16.

Chạy:
    python verification/_run_v2.py
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import io
import os
import sys
import time
from typing import Any, Callable

import joblib
import pandas as pd


CURR_DIR = os.path.dirname(os.path.abspath(__file__))
if CURR_DIR not in sys.path:
    sys.path.insert(0, CURR_DIR)

from baseline_ols import BaselineOLS
from data_loader import aggregate_to_invoices, load_and_preprocess_raw, prepare_datasets
from evaluate import calculate_metrics, plot_distributions
from tobit_model import TobitModel
from twopart_model import TwoPartModel


@dataclass(frozen=True)
class PipelineConfig:
    """Cấu hình đường dẫn và tham số cho pipeline kiểm chứng."""

    csv_path: str
    results_dir: str
    models_dir: str
    random_state: int = 42
    sample_rows: int = 500

    @classmethod
    def default(cls) -> "PipelineConfig":
        base_dir = os.path.dirname(CURR_DIR)
        root_dir = os.path.dirname(base_dir)
        csv_path = os.path.join(root_dir, "online_retail_II.csv")
        if not os.path.exists(csv_path):
            csv_path = os.path.join(base_dir, "online_retail_II.csv")
        return cls(
            csv_path=csv_path,
            results_dir=os.path.join(CURR_DIR, "results"),
            models_dir=os.path.join(CURR_DIR, "models"),
        )


def configure_console_utf8() -> None:
    """Đảm bảo stdout/stderr hiển thị đúng tiếng Việt trên Windows console."""
    if sys.platform != "win32":
        return
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")


def print_banner(title: str, width: int = 85) -> None:
    """In tiêu đề phân tách cho từng giai đoạn của pipeline."""
    print("\n" + "=" * width)
    print(title)
    print("=" * width)


def prepare_and_save_data(config: PipelineConfig) -> dict[str, Any]:
    """Tải dữ liệu, tổng hợp theo hóa đơn, chia tập dữ liệu và lưu scaler."""
    df_raw = load_and_preprocess_raw(config.csv_path)
    invoice_df = aggregate_to_invoices(df_raw)

    sample_path = os.path.join(config.results_dir, "invoice_sample.csv")
    invoice_df.head(config.sample_rows).to_csv(sample_path, index=False)

    data = prepare_datasets(invoice_df, random_state=config.random_state)
    joblib.dump(data["scaler"], os.path.join(config.models_dir, "scaler.joblib"))
    return data


def _log_ols_details(model: BaselineOLS) -> None:
    print(f"   -> OLS Intercept: {model.intercept_:.4f}")
    print(f"   -> OLS Coefficients: {model.coef_}")


def _log_tobit_details(model: TobitModel) -> None:
    print(f"   -> Tobit Intercept: {model.intercept_:.4f}")
    print(f"   -> Tobit Beta: {model.coef_}")
    print(f"   -> Tobit Sigma: {model.sigma_:.4f}")


def _log_twopart_details(model: TwoPartModel) -> None:
    print(f"   -> Duan's Smearing Factor: {model.smearing_factor_:.4f}")


def train_and_save_models(
    X_train: Any,
    y_train: Any,
    models_dir: str,
) -> dict[str, Any]:
    """Huấn luyện, lưu file .joblib và in thông số cho cả 3 mô hình."""
    print_banner("[TRAINING] Bắt đầu huấn luyện 3 mô hình trên tập Train (70%)...")

    model_specs: list[tuple[str, str, Callable[[], Any], str, Callable[[Any], None]]] = [
        (
            "Baseline OLS",
            "1. Đang huấn luyện Baseline OLS (Linear Regression)...",
            BaselineOLS,
            "ols_model.joblib",
            _log_ols_details,
        ),
        (
            "Tobit Model (MLE)",
            "2. Đang huấn luyện Tobit Type I (MLE qua Scipy Optimize)...",
            TobitModel,
            "tobit_model.joblib",
            _log_tobit_details,
        ),
        (
            "Two-Part Hurdle Model",
            "3. Đang huấn luyện Two-Part Hurdle Model...",
            TwoPartModel,
            "twopart_model.joblib",
            _log_twopart_details,
        ),
    ]

    trained_models: dict[str, Any] = {}
    for display_name, status_msg, factory, filename, log_fn in model_specs:
        print(f"\n{status_msg}")
        model = factory().fit(X_train, y_train)
        joblib.dump(model, os.path.join(models_dir, filename))
        log_fn(model)
        trained_models[display_name] = model

    return trained_models


def evaluate_and_save_results(
    models: dict[str, Any],
    X_test: Any,
    y_test: Any,
    results_dir: str,
) -> pd.DataFrame:
    """Đánh giá các mô hình trên tập Test, lưu bảng benchmark và vẽ biểu đồ."""
    print_banner("[EVALUATION] Đánh giá đối chứng trên tập Test độc lập (15%)...")

    preds_dict = {name: model.predict(X_test) for name, model in models.items()}
    results_list = [
        calculate_metrics(y_test, preds, name) for name, preds in preds_dict.items()
    ]
    df_results = pd.DataFrame(results_list)

    csv_results_path = os.path.join(results_dir, "verification_benchmark.csv")
    df_results.to_csv(csv_results_path, index=False, encoding="utf-8-sig")
    print(f"\n[KẾT QUẢ ĐỐI CHỨNG ĐÃ LƯU TẠI: {csv_results_path}]")
    print(df_results.to_string(index=False))

    plot_path = os.path.join(results_dir, "verification_comparison.png")
    plot_distributions(y_test, preds_dict, plot_path)
    return df_results


def run_pipeline(config: PipelineConfig | None = None) -> pd.DataFrame:
    """Chạy toàn bộ quy trình kiểm chứng thực nghiệm."""
    start_time = time.time()
    cfg = config or PipelineConfig.default()
    os.makedirs(cfg.results_dir, exist_ok=True)
    os.makedirs(cfg.models_dir, exist_ok=True)

    print("=" * 85)
    print("CHƯƠNG TRÌNH KIỂM CHỨNG ĐỀ TÀI ML16 - ĐỒ ÁN CƠ SỞ NGÀNH KHMT")
    print("ĐỀ TÀI: ƯỚC LƯỢNG MỨC CHI TIÊU CHO SẢN PHẨM KÈM (ADD-ON ITEMS)")
    print("=" * 85)

    data = prepare_and_save_data(cfg)
    models = train_and_save_models(data["X_train"], data["y_train"], cfg.models_dir)
    df_results = evaluate_and_save_results(
        models, data["X_test"], data["y_test"], cfg.results_dir
    )

    elapsed = time.time() - start_time
    print(f"\n[HOÀN TẤT] Tổng thời gian thực hiện: {elapsed:.2f} giây.")
    return df_results


def parse_args() -> argparse.Namespace:
    """Đọc tham số dòng lệnh tùy chọn cho pipeline."""
    default_cfg = PipelineConfig.default()
    parser = argparse.ArgumentParser(description="Chạy quy trình kiểm chứng ML16 (v2).")
    parser.add_argument(
        "--csv",
        default=default_cfg.csv_path,
        help="Đường dẫn tới file dữ liệu online_retail_II.csv",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=default_cfg.random_state,
        help="Random state khi chia dữ liệu",
    )
    return parser.parse_args()


if __name__ == "__main__":
    configure_console_utf8()
    args = parse_args()
    base_cfg = PipelineConfig.default()
    custom_cfg = PipelineConfig(
        csv_path=args.csv,
        results_dir=base_cfg.results_dir,
        models_dir=base_cfg.models_dir,
        random_state=args.seed,
        sample_rows=base_cfg.sample_rows,
    )
    run_pipeline(custom_cfg)
