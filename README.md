# Vertex AI Studio Frontend App with Node.js Backend

This repository contains a frontend and a Node.js backend, designed to run together.
The backend acts as a proxy, handling Google Cloud API calls.

This project is intended for demonstration and prototyping purposes only.
It is not intended for use in a production environment.

## Prerequisites

To run this application locally, you need:

*   **[Google Cloud SDK / gcloud CLI](https://cloud.google.com/sdk/docs/install)**: Follow the instructions to install the SDK.

*   **gcloud Initialization**:
    *   Initialize the gcloud CLI:
        ```bash
        gcloud init
        ```
    *   Authenticate for Application Default Credentials (needed to call Google Cloud APIs):
        ```bash
        gcloud auth application-default login
        ```

*   **Node.js and npm**: Ensure you have Node.js and its package manager, `npm`, installed on your machine.

## Project Structure

The project is organized into two main directories:

*   `frontend/`: Contains the Frontend application code.
*   `backend/`: Contains the Node.js/Express server code to proxy Google Cloud API calls.

## Backend Environment Variables

The `backend/.env.local` file is automatically generated when you download this application.
It contains essential Google Cloud environment variables pre-configured based on your project settings at the time of download.

The variables set in `backend/.env.local` are:
*   `API_BACKEND_PORT`: The port the backend API server listens on (e.g., `5000`).
*   `API_PAYLOAD_MAX_SIZE`: The maximum size of the request payload accepted by the backend server (e.g., `5mb`).
*   `GOOGLE_CLOUD_LOCATION`: The Google Cloud region associated with your project.
*   `GOOGLE_CLOUD_PROJECT`: Your Google Cloud Project ID.

**Note:** These variables are automatically populated during the download process.
You can modify the values in `backend/.env.local` if you need to change them.

## Installation and Running the App

To install dependencies and run your Google Cloud Vertex AI Studio App locally, execute the following command:

```bash
npm install && npm run dev
```

## Deployment to Google Cloud Run

This application is ready to be containerized and deployed to Google Cloud Run.

### 1. Local Container Testing
To verify the application locally before deploying, follow these steps:

1. **Build the image**:
   ```bash
   docker build -t doc2audio .
   ```

2. **Run the container**:
   Pass the required environment variables and mount your local credentials:
   ```bash
   docker run -it -p 8080:8080 \
     -e GOOGLE_CLOUD_PROJECT=[YOUR_PROJECT_ID] \
     -e GOOGLE_CLOUD_LOCATION=[YOUR_LOCATION] \
     -e PROXY_HEADER=[YOUR_PROXY_HEADER] \
     -e GOOGLE_APPLICATION_CREDENTIALS=/tmp/keys/creds.json \
     -v ~/.config/gcloud/application_default_credentials.json:/tmp/keys/creds.json \
     doc2audio
   ```
3. **Access the app**: Visit `http://localhost:8080`.

### 2. Cloud Run Deployment

1. **Build and push the image to Google Cloud**:
   ```bash
   gcloud builds submit --tag gcr.io/[PROJECT_ID]/doc2audio
   ```

2. **Deploy to Cloud Run**:
   Replace the placeholders with your actual project details:
   ```bash
   gcloud run deploy doc2audio \
     --image gcr.io/[PROJECT_ID]/doc2audio \
     --platform managed \
     --region [REGION] \
     --allow-unauthenticated \
     --service-account [SERVICE_ACCOUNT_EMAIL] \
     --timeout 300 \
     --set-env-vars GOOGLE_CLOUD_PROJECT=[PROJECT_ID],GOOGLE_CLOUD_LOCATION=[REGION],PROXY_HEADER=[PROXY_HEADER]
   ```

**Permissions Note**: Ensure the service account used has the `aiplatform.user` role assigned to call the Vertex AI APIs.

## Enterprise Security: Identity-Aware Proxy (IAP)

For production applications requiring internal-only access with strong identity verification, you can enable **Identity-Aware Proxy (IAP)**. Note that IAP for Cloud Run requires an **HTTPS Load Balancer**.

### Setup Overview:
1.  **Configure Ingress**: Set the Cloud Run ingress to "Internal and Cloud Load Balancing".
    ```bash
    gcloud run services update doc2audio --ingress internal-and-cloud-load-balancing
    ```
2.  **Create a Load Balancer**:
    *   Create a Serverless Network Endpoint Group (NEG) for the Cloud Run service.
    *   Create a Backend Service and add the NEG as a backend.
    *   Create a URL map, target proxy, and forwarding rule (requires a managed SSL certificate and domain).
3.  **Enable IAP**:
    *   Enable IAP on the Backend Service via the Google Cloud Console or `gcloud compute backend-services update`.
4.  **Access Control**: Grant the `IAP-secured Web App User` role to the specific users or groups allowed to access the app.

By using IAP, you can remove `--allow-unauthenticated` from the deployment command and rely on Google's identity-based access control.
