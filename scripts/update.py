"""Daily pipeline: fetch new data -> parse -> analyze -> docs/data/*.json.
First run downloads full history (~1-2 h, throttled). Later runs only
fetch the last two months of CB files and refresh the current TWSE month."""
import datetime as dt
import fetch_taiex
import fetch_cb
import parse_cb
import analyze

if __name__ == "__main__":
    fetch_taiex.run()
    start = (dt.date.today().replace(day=1) - dt.timedelta(days=1)).strftime("%Y-%m")
    fetch_cb.run(start)
    parse_cb.parse_quotes()
    parse_cb.parse_board()
    analyze.main()
