package io.github.hhamelius.travellingkings.api;

import io.github.hhamelius.travellingkings.model.Place;
import io.github.hhamelius.travellingkings.problem.ResourceNotFoundException;
import io.github.hhamelius.travellingkings.repository.PlaceRepository;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import java.util.List;

@Path("/places")
@Produces(MediaType.APPLICATION_JSON)
public class PlaceResource {

    private final PlaceRepository placeRepository;

    public PlaceResource(PlaceRepository placeRepository) {
        this.placeRepository = placeRepository;
    }

    @GET
    public List<Place> listPlaces(@QueryParam("needsReview") String needsReview) {
        return placeRepository.listPlacesWithCharters(QueryParameters.bool("needsReview", needsReview));
    }

    @GET
    @Path("{placeId}")
    public Place getPlace(@PathParam("placeId") int placeId) {
        return placeRepository.findPlace(placeId)
                .orElseThrow(() -> new ResourceNotFoundException("No place with id " + placeId));
    }
}
