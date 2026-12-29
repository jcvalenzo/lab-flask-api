FROM python:3.11-slim
WORKDIR /app
COPY back/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY back/ .
CMD ["python", "app.py"]